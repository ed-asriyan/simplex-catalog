//! What the relays check offers and what it needs. `None` from the outside is always "could not be asked":
//! the check is then not made, and nothing of it is written.

use std::future::Future;

/// A page of a list: its size, and its number from 1. Every function that gives a list is asked for a page
/// of it and gives `PageOf`, so no list is cut short where nobody sees it.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Page {
    pub size: u32,
    pub number: u32,
}

/// One page of a list, and how many the list holds in all.
#[derive(Debug, Clone, PartialEq)]
pub struct PageOf<T> {
    pub items: Vec<T>,
    pub total: u32,
}

/// A relay the catalog lists.
#[derive(Debug, Clone, PartialEq)]
pub struct Relay {
    pub id: String,
    /// The address it was added with.
    pub url: String,
}

/// What a relay answers with when it is tested (US-D22).
#[derive(Debug, Clone, PartialEq)]
pub struct RelayProfile {
    pub name: String,
    /// Its image, as a data URI.
    pub image: Option<String>,
}

/// What one test of a relay found (US-D22, US-D23).
#[derive(Debug, Clone, PartialEq)]
pub enum RelayCheck {
    /// It did not answer as a chat relay.
    Offline,
    /// It answered as a chat relay, with its profile.
    Online { profile: RelayProfile },
}

/// Why a run failed: what it checks could not be read, or a check could not be written.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RunError {
    NotRead,
    NotWritten,
}

pub trait Inbound {
    /// Reads every page of the relays, and checks each, once, in a random order, and writes a check of each;
    /// a relay whose test cannot be asked is asked once and then again up to `retry_count` times, and then
    /// not written (US-D22…US-D24). An error when the relays could not be read or a check could not be
    /// written, so that the run is not taken for a success.
    fn check_relays(&self, retry_count: u32) -> impl Future<Output = Result<(), RunError>>;
}

pub trait Outbound {
    /// Tests the relay at `url` over the SimpleX network (US-D22, US-D23).
    fn test_relay(&self, url: &str) -> impl Future<Output = Option<RelayCheck>>;

    /// The page of the relays the catalog lists, by when they were added.
    fn read_relays(&self, page: Page) -> impl Future<Output = Option<PageOf<Relay>>>;

    /// Puts the profile in place of the relay's (US-D22).
    fn replace_relay_profile(
        &self,
        relay_id: &str,
        profile: &RelayProfile,
    ) -> impl Future<Output = Option<()>>;

    /// Adds a check of the relay: online or offline, at the time it is written; the profile is not part of
    /// it, and is written by `replace_relay_profile` (US-D24).
    fn create_relay_check(
        &self,
        relay_id: &str,
        check: &RelayCheck,
    ) -> impl Future<Output = Option<()>>;
}
