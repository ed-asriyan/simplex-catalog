//! What the servers check offers and what it needs. `None` from the outside is always "could not be asked".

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

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Protocol {
    Smp,
    Xftp,
}

/// A server the catalog lists.
#[derive(Debug, Clone, PartialEq)]
pub struct Server {
    pub id: String,
    pub protocol: Protocol,
    /// Its certificate fingerprint.
    pub identity: String,
    /// Its host, a name or an address as its address names it, without a port.
    pub host: String,
    /// Its port; `None` for the default of its protocol (US-B44).
    pub port: Option<u16>,
}

/// Whether a server answered its test (US-B48).
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Availability {
    Online,
    Offline,
}

/// What one test of a server found (US-B48, US-B56).
#[derive(Debug, Clone, PartialEq)]
pub struct ServerTest {
    pub availability: Availability,
    /// The address the server answered with for complaints, as it reads in the information it sent; `None`
    /// when it sent none.
    pub complaints_address: Option<String>,
}

/// What a server is, beside its address, as a check of it found (US-B49, US-B50, US-B56).
#[derive(Debug, Clone, PartialEq)]
pub struct ServerProfile {
    /// The location of its host: a country's ISO code, or `TOR`, `I2P` or `YGGDRASIL`.
    pub country: String,
    /// Whether it has an info page, at its port (US-B50).
    pub info_page_available: bool,
    /// Its address for complaints, `Some(None)` for none (US-B56b); `None` when the server did not answer, and
    /// keeps the one it has (US-B56c).
    pub complaints_address: Option<Option<String>>,
}

/// Why a run failed: what it checks could not be read, or a check or a profile could not be written.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RunError {
    NotRead,
    NotWritten,
}

pub trait Inbound {
    /// Reads every page of the servers, and checks each, once, in a random order, and writes a check of each
    /// whose test was answered and whose host has a location; a server's test is asked once and then again up
    /// to `retry_count` times while it is not online (US-B48, US-B51). What the check found of the server replaces its
    /// profile (US-B49, US-B50, US-B56…US-B56c). An error when the servers could not be read, or a check or a
    /// profile could not be written, so that the run is not taken for a success.
    fn check_servers(&self, retry_count: u32) -> impl Future<Output = Result<(), RunError>>;
}

pub trait Outbound {
    /// Tests the server at `url` (`smp://<identity>@<host>`, `xftp://…`, `:<port>` after the host when the
    /// server has one) over the SimpleX network (US-B48, US-B56).
    fn test_server(&self, url: &str) -> impl Future<Output = Option<ServerTest>>;

    /// The ISO code of the country of a host on the clearnet, a name or an address; `None` when none is
    /// found (US-B49).
    fn country(&self, host: &str) -> impl Future<Output = Option<String>>;

    /// Whether the page at `url` (the server's host, and its port when it has one) answers and mentions SimpleX
    /// (US-B50).
    fn available(&self, url: &str) -> impl Future<Output = bool>;

    /// The page of the servers the catalog lists, by when they were added.
    fn read_servers(&self, page: Page) -> impl Future<Output = Option<PageOf<Server>>>;

    /// Adds a check of the server, which found it so (US-B48); `None` when it was not taken.
    fn create_server_check(
        &self,
        server_id: &str,
        availability: Availability,
    ) -> impl Future<Output = Option<()>>;

    /// Puts the profile in place of the one the server has (US-B49, US-B50, US-B56); `None` when it was not taken.
    fn replace_server_profile(
        &self,
        server: &Server,
        profile: &ServerProfile,
    ) -> impl Future<Output = Option<()>>;
}
