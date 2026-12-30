//! What the bots check offers and what it needs. Each function of the outside is one step of a check, so
//! that the check itself, which steps it takes and what it makes of their answers, is the component's.
//! `None` from the outside is always "could not be asked": the check is then not made, and nothing of it is
//! written.

use std::future::Future;
use std::time::Duration;

/// A page of a list: its size, and its number from 1. Every port that gives a list is asked for a page of it
/// and gives `PageOf`, so no list is cut short where nobody sees it.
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

/// A bot the catalog lists and the maintainer has approved.
#[derive(Debug, Clone, PartialEq)]
pub struct Bot {
    pub id: String,
    /// The address it was added with.
    pub address: String,
}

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

/// A one-off identity on the SimpleX network that one check of a bot is made as, and that connects incognito,
/// so that a bot never sees two checks as the same contact (US-C25).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Visitor(pub i64);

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

/// A bot that accepted a visitor as a contact.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Contact(pub i64);

/// What a bot did with a visitor's asking for a contact, within the time limit (US-C25).
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Connection {
    Accepted(Contact),
    NotAccepted,
}

/// What a bot wrote first to a visitor it accepted, within the time limit (US-C27).
#[derive(Debug, Clone, PartialEq)]
pub enum FirstMessage {
    /// Its text.
    Wrote(String),
    Silent,
}

/// What one check of a bot found (US-C25, US-C27).
#[derive(Debug, Clone, PartialEq)]
pub enum BotCheck {
    /// It did not accept the contact within the time limit, or its address gives no profile.
    Offline,
    /// It accepted the contact within the time limit.
    Online {
        /// What it wrote first after accepting the contact, within the time limit; `None` when it wrote nothing.
        first_message: Option<String>,
    },
}

/// Why a run failed: what it checks could not be read, or a check could not be written.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RunError {
    NotRead,
    NotWritten,
}

pub trait Inbound {
    /// Reads every page of the approved bots, and checks each, once, in a random order, and writes a check of
    /// each that could be made; a bot is checked once and then again up to `retry_count` times while it is not
    /// online or its check could not be made (US-C22…US-C28). An error when the bots could not be read or a
    /// check could not be written, so that the run is not taken for a success.
    fn check_bots(&self, retry_count: u32) -> impl Future<Output = Result<(), RunError>>;
}

pub trait Outbound {
    /// A new visitor, which no check before has been made as.
    fn new_visitor(&self) -> impl Future<Output = Option<Visitor>>;

    /// Looks the bot's `address` up, as the visitor, without connecting to it (US-C24, US-C26).
    fn look_up(&self, visitor: Visitor, address: &str) -> impl Future<Output = Option<BotAddress>>;

    /// Asks the bot behind `link` for a contact, incognito, as the visitor, and waits up to `within` for it
    /// to accept (US-C25).
    fn connect(
        &self,
        visitor: Visitor,
        link: &str,
        within: Duration,
    ) -> impl Future<Output = Option<Connection>>;

    /// Waits up to `within` for the contact's first message (US-C27).
    fn first_message(
        &self,
        visitor: Visitor,
        contact: Contact,
        within: Duration,
    ) -> impl Future<Output = Option<FirstMessage>>;

    /// Deletes the contact and the messages of its chat, and sends the bot a notice of it, on which the bot
    /// drops the connection; `None` when it could not be deleted (US-C34).
    fn delete_contact(&self, visitor: Visitor, contact: Contact) -> impl Future<Output = Option<()>>;

    /// The page of the approved bots, by when they were added (US-C22, US-C23).
    fn read_bots(&self, page: Page) -> impl Future<Output = Option<PageOf<Bot>>>;

    /// Puts the profile and its commands in place of the bot's; a command it does not list is the bot's no
    /// more (US-C24).
    fn replace_bot_profile(
        &self,
        bot_id: &str,
        profile: &BotProfile,
    ) -> impl Future<Output = Option<()>>;

    /// Puts the text in place of the bot's first message: the welcome message of its address (US-C27b), or what
    /// it wrote first (US-C27).
    fn replace_bot_first_message(
        &self,
        bot_id: &str,
        text: &str,
    ) -> impl Future<Output = Option<()>>;

    /// Adds a check of the bot: online or offline, at the time it is written; its first message is not part
    /// of it, and is written by `replace_bot_first_message` (US-C25, US-C28).
    fn create_bot_check(&self, bot_id: &str, check: &BotCheck) -> impl Future<Output = Option<()>>;
}
