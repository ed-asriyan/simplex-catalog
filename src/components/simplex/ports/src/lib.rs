//! What the SimpleX CLI offers its app. `None` is always "could not be asked": the CLI could not be reached,
//! or did not answer.

use std::future::Future;
use std::time::Duration;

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
    /// The SimpleX address in the information the server answered with as the address for complaints, as it
    /// reads there; `None` when the server answered with no information or with none in it (US-B56).
    pub complaints_address: Option<String>,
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

/// A one-off user of the CLI, made the active one, that connects incognito, so that a bot never sees two
/// visits as the same contact (US-C25).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Visitor(pub i64);

/// A bot that accepted a visitor as a contact.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Contact(pub i64);

/// A command a bot's profile offers (US-C24).
#[derive(Debug, Clone, PartialEq)]
pub struct BotCommand {
    pub keyword: String,
    pub label: String,
}

/// What a bot's address says of it (US-C24).
#[derive(Debug, Clone, PartialEq)]
pub struct BotProfile {
    pub name: String,
    pub description: Option<String>,
    /// Its image, as a data URI.
    pub photo: Option<String>,
    pub commands: Vec<BotCommand>,
}

/// What a bot's address gives when it is looked up (US-C24, US-C26).
#[derive(Debug, Clone, PartialEq)]
pub struct BotAddress {
    /// The profile in the address's link data; `None` when it has none.
    pub profile: Option<BotProfile>,
    /// The text of the welcome message in the address's link data, which SimpleX shows before connecting;
    /// `None` when the link data has none, or one with no text (US-C27, US-C27b).
    pub welcome_message: Option<String>,
    /// The link a contact is asked through.
    pub link: String,
}

/// What a bot did with a visitor's asking for a contact, within the time given (US-C25).
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Connection {
    Accepted(Contact),
    NotAccepted,
}

/// What a bot wrote first to a visitor it accepted, within the time given (US-C27).
#[derive(Debug, Clone, PartialEq)]
pub enum FirstMessage {
    /// Its text.
    Wrote(String),
    Silent,
}

pub trait Inbound {
    /// Tests the server at `url` (`/_server test`): online when the CLI answers with a test result and no
    /// failure (US-B48), with the address for complaints in the information the server answered with, when
    /// it gave one (US-B56). A server that did not answer has none.
    fn test_server(&self, url: &str) -> impl Future<Output = Option<ServerTest>>;

    /// Tests the relay at `url` (`/_relay test`): online, with its profile, when it answers as a chat relay
    /// (US-D22, US-D23).
    fn test_relay(&self, url: &str) -> impl Future<Output = Option<RelayCheck>>;

    /// A new user of the CLI, made the active one.
    fn new_visitor(&self) -> impl Future<Output = Option<Visitor>>;

    /// The plan of a bot's `address`, as the visitor, without connecting to it (US-C24, US-C26).
    fn look_up(&self, visitor: Visitor, address: &str) -> impl Future<Output = Option<BotAddress>>;

    /// Asks the bot behind `link` for a contact, incognito, as the visitor, and waits up to `within` for it
    /// to accept (US-C25).
    fn connect(
        &self,
        visitor: Visitor,
        link: &str,
        within: Duration,
    ) -> impl Future<Output = Option<Connection>>;

    /// Waits up to `within` for the first message the visitor receives in a direct chat (US-C27).
    fn first_message(
        &self,
        visitor: Visitor,
        contact: Contact,
        within: Duration,
    ) -> impl Future<Output = Option<FirstMessage>>;

    /// Deletes the contact and the messages of its chat, and sends the bot a notice of it, on which the bot
    /// drops the connection; `None` when it could not be deleted (US-C34).
    fn delete_contact(&self, visitor: Visitor, contact: Contact) -> impl Future<Output = Option<()>>;
}
