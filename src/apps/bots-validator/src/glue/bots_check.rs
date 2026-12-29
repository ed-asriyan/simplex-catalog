//! `bots_check`'s outbound port, of `simplex` and the database.

use std::sync::Arc;
use std::time::Duration;

use bots_check_ports::{
    Bot, BotAddress, BotCheck, BotCommand, BotProfile, Connection, Contact, FirstMessage,
    Page, PageOf, Visitor,
};

use super::database::Database;

pub struct BotsCheckGlue<S> {
    pub simplex: Arc<S>,
    pub database: Arc<Database>,
}

impl<S: simplex_ports::Inbound> bots_check_ports::Outbound for BotsCheckGlue<S> {
    async fn new_visitor(&self) -> Option<Visitor> {
        self.simplex.new_visitor().await.map(visitor)
    }

    async fn look_up(&self, visitor: Visitor, address: &str) -> Option<BotAddress> {
        self.simplex
            .look_up(simplex_visitor(visitor), address)
            .await
            .map(bot_address)
    }

    async fn connect(&self, visitor: Visitor, link: &str, within: Duration) -> Option<Connection> {
        self.simplex
            .connect(simplex_visitor(visitor), link, within)
            .await
            .map(connection)
    }

    async fn first_message(
        &self,
        visitor: Visitor,
        contact: Contact,
        within: Duration,
    ) -> Option<FirstMessage> {
        self.simplex
            .first_message(simplex_visitor(visitor), simplex_contact(contact), within)
            .await
            .map(first_message)
    }

    async fn delete_contact(&self, visitor: Visitor, contact: Contact) -> Option<()> {
        self.simplex
            .delete_contact(simplex_visitor(visitor), simplex_contact(contact))
            .await
    }

    async fn read_bots(&self, page: Page) -> Option<PageOf<Bot>> {
        self.database.read_bots(page).await
    }

    async fn replace_bot_profile(&self, bot_id: &str, profile: &BotProfile) -> Option<()> {
        self.database.replace_bot_profile(bot_id, profile).await
    }

    async fn replace_bot_first_message(&self, bot_id: &str, text: &str) -> Option<()> {
        self.database.replace_bot_first_message(bot_id, text).await
    }

    async fn create_bot_check(&self, bot_id: &str, check: &BotCheck) -> Option<()> {
        self.database.create_bot_check(bot_id, check).await
    }
}

fn visitor(simplex_ports::Visitor(id): simplex_ports::Visitor) -> Visitor {
    Visitor(id)
}

fn simplex_visitor(Visitor(id): Visitor) -> simplex_ports::Visitor {
    simplex_ports::Visitor(id)
}

fn contact(simplex_ports::Contact(id): simplex_ports::Contact) -> Contact {
    Contact(id)
}

fn simplex_contact(Contact(id): Contact) -> simplex_ports::Contact {
    simplex_ports::Contact(id)
}

fn bot_address(
    simplex_ports::BotAddress {
        profile,
        welcome_message,
        link,
    }: simplex_ports::BotAddress,
) -> BotAddress {
    BotAddress {
        profile: bot_profile(profile),
        welcome_message,
        link,
    }
}

fn bot_profile(profile: Option<simplex_ports::BotProfile>) -> Option<BotProfile> {
    profile.map(profile_of)
}

fn profile_of(
    simplex_ports::BotProfile {
        name,
        description,
        photo,
        commands,
    }: simplex_ports::BotProfile,
) -> BotProfile {
    BotProfile {
        name,
        description,
        photo,
        commands: bot_commands(commands),
    }
}

fn bot_commands(commands: Vec<simplex_ports::BotCommand>) -> Vec<BotCommand> {
    commands.into_iter().map(bot_command).collect()
}

fn bot_command(
    simplex_ports::BotCommand { keyword, label }: simplex_ports::BotCommand,
) -> BotCommand {
    BotCommand { keyword, label }
}

fn connection(connection: simplex_ports::Connection) -> Connection {
    match connection {
        simplex_ports::Connection::Accepted(accepted) => Connection::Accepted(contact(accepted)),
        simplex_ports::Connection::NotAccepted => Connection::NotAccepted,
    }
}

fn first_message(message: simplex_ports::FirstMessage) -> FirstMessage {
    match message {
        simplex_ports::FirstMessage::Wrote(text) => FirstMessage::Wrote(text),
        simplex_ports::FirstMessage::Silent => FirstMessage::Silent,
    }
}
