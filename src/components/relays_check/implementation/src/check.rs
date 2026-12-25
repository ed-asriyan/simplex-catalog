//! The relays are checked in a random order, so that a relay late in the list is not always the one a long
//! run reaches last.

use log::{error, info};
use rand::seq::SliceRandom;

use crate::ports::{Inbound, Outbound, Page, Relay, RelayCheck, RunError};

/// How many relays one page asks for.
const PAGE_SIZE: u32 = 1000;

pub(crate) struct RelaysCheck<O: Outbound> {
    outbound: O,
}

impl<O: Outbound> RelaysCheck<O> {
    pub(crate) fn new(outbound: O) -> Self {
        Self { outbound }
    }

    /// Every relay of the list, page after page until the list's total is read. `None` when a page could not be
    /// read: a list read in part is not checked as if it were whole.
    async fn read_all_relays(&self) -> Option<Vec<Relay>> {
        let mut relays: Vec<Relay> = Vec::new();
        let mut number = 1;
        loop {
            let page = self
                .outbound
                .read_relays(Page { size: PAGE_SIZE, number })
                .await?;
            let is_empty = page.items.is_empty();
            relays.extend(page.items);
            if is_empty || relays.len() >= page.total as usize {
                return Some(relays);
            }
            number += 1;
        }
    }

    async fn test_relay(&self, url: &str, retry_count: u32) -> Option<RelayCheck> {
        for attempt in 0..=retry_count {
            info!("Checking relay: {} (attempt {})", url, attempt + 1);
            if let Some(check) = self.outbound.test_relay(url).await {
                info!("Relay check: {:?}", check);
                return Some(check);
            }
            error!("Failed to test relay {}", url);
        }
        None
    }

    async fn write_check(&self, relay: &Relay, check: &RelayCheck) -> Result<(), RunError> {
        if let RelayCheck::Online { profile } = check
            && self
                .outbound
                .replace_relay_profile(&relay.id, profile)
                .await
                .is_none()
        {
            error!("Failed to replace the profile of relay {}", relay.id);
            return Err(RunError::NotWritten);
        }
        if self
            .outbound
            .create_relay_check(&relay.id, check)
            .await
            .is_none()
        {
            error!("Failed to create the check of relay {}", relay.id);
            return Err(RunError::NotWritten);
        }
        Ok(())
    }
}

impl<O: Outbound> Inbound for RelaysCheck<O> {
    async fn check_relays(&self, retry_count: u32) -> Result<(), RunError> {
        let Some(mut relays) = self.read_all_relays().await else {
            error!("Failed to retrieve relays from the database");
            return Err(RunError::NotRead);
        };
        info!("Retrieved {} relays", relays.len());
        relays.shuffle(&mut rand::rng());
        let mut result = Ok(());
        for relay in &relays {
            if let Some(check) = self.test_relay(&relay.url, retry_count).await
                && let Err(error) = self.write_check(relay, &check).await
            {
                result = Err(error);
            }
        }
        result
    }
}

