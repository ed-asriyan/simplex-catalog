//! `relays_check`'s outbound port, of `simplex` and the database.

use std::sync::Arc;

use relays_check::ports::{Page, PageOf, Relay, RelayCheck, RelayProfile};

use super::database::Database;

pub struct RelaysCheckGlue<S> {
    pub simplex: Arc<S>,
    pub database: Arc<Database>,
}

impl<S: simplex::ports::Inbound> relays_check::ports::Outbound for RelaysCheckGlue<S> {
    async fn test_relay(&self, url: &str) -> Option<RelayCheck> {
        self.simplex.test_relay(url).await.map(relay_check)
    }

    async fn read_relays(&self, page: Page) -> Option<PageOf<Relay>> {
        self.database.read_relays(page).await
    }

    async fn replace_relay_profile(&self, relay_id: &str, profile: &RelayProfile) -> Option<()> {
        self.database.replace_relay_profile(relay_id, profile).await
    }

    async fn create_relay_check(&self, relay_id: &str, check: &RelayCheck) -> Option<()> {
        self.database.create_relay_check(relay_id, check).await
    }
}

fn relay_check(check: simplex::ports::RelayCheck) -> RelayCheck {
    match check {
        simplex::ports::RelayCheck::Offline => RelayCheck::Offline,
        simplex::ports::RelayCheck::Online { profile } => RelayCheck::Online {
            profile: relay_profile(profile),
        },
    }
}

fn relay_profile(
    simplex::ports::RelayProfile { name, image }: simplex::ports::RelayProfile,
) -> RelayProfile {
    RelayProfile { name, image }
}
