//! The CLI, over its websocket: one client and the one stream of its events, which a visitor of a bot shares.
//!
//! The client is made at the first thing a visitor does, not before: the client library speaks to CLIs of
//! one range of versions only, and a test of a server or a relay, which talks to the CLI on its own
//! (`probe`), works with a CLI outside it.
//!
//! The CLI sends every event of every user it holds down that one stream, so a wait reads it and passes by
//! the events of other users, and those of a visitor an earlier check gave up on. A visitor is a new user of
//! the CLI, made the active one, that connects incognito (US-C25).

use std::sync::Arc;
use std::time::Duration;

use futures::StreamExt as _;
use log::{error, warn};
use simploxide_client::{
    prelude::*,
    types::{ChatBotCommand, ConnectionPlan, ContactAddressPlan, PlanResolveMode},
    ws::{Client, EventStream},
};
use tokio::sync::{Mutex, OnceCell};

use crate::ports::{
    BotAddress, BotCommand, BotProfile, Connection, Contact, FirstMessage, Inbound,
    RelayCheck, ServerTest, Visitor,
};
use crate::probe;

/// The CLI's address, which a test of a server or a relay connects to on its own, and the one client of the
/// CLI and its events, once a visitor has needed them.
pub(crate) struct SimplexCli {
    uri: String,
    session: OnceCell<Option<Session>>,
}

/// One client of the CLI and its events.
struct Session {
    client: Client,
    events: Arc<Mutex<EventStream>>,
}

impl SimplexCli {
    pub(crate) fn new(uri: &str) -> Self {
        Self {
            uri: uri.to_string(),
            session: OnceCell::new(),
        }
    }

    /// The client and its events, connected at the first call; `None` when the CLI could not be reached,
    /// then and at every later call.
    async fn session(&self) -> Option<&Session> {
        self.session
            .get_or_init(|| async {
                match simploxide_client::ws::connect(&self.uri).await {
                    Ok((client, events)) => Some(Session {
                        client,
                        events: Arc::new(Mutex::new(events)),
                    }),
                    Err(e) => {
                        error!("Could not connect to the SimpleX CLI at {}: {e}", self.uri);
                        None
                    }
                }
            })
            .await
            .as_ref()
    }

    /// Reads the events until `pick` picks one, for up to `within`: `Some(None)` when the time ran out,
    /// `None` when the stream ended.
    async fn wait_for<T>(
        &self,
        within: Duration,
        mut pick: impl FnMut(&Event) -> Option<T>,
    ) -> Option<Option<T>> {
        let mut events = self.session().await?.events.lock().await;
        let wait = async {
            while let Some(event) = events.next().await {
                match event {
                    Ok(event) => {
                        if let Some(picked) = pick(&event) {
                            return Some(picked);
                        }
                    }
                    Err(e) => warn!("An event of the SimpleX CLI could not be read: {e}"),
                }
            }
            error!("The SimpleX CLI's events ended");
            None
        };
        match tokio::time::timeout(within, wait).await {
            Ok(Some(picked)) => Some(Some(picked)),
            Ok(None) => None,
            Err(_) => Some(None),
        }
    }
}

/// The profile in the link data of a contact address; `None` when the plan is not a contact address's or
/// has no link data (US-C26).
fn profile_of(plan: &ConnectionPlan) -> Option<BotProfile> {
    let ConnectionPlan::ContactAddress {
        contact_address_plan:
            ContactAddressPlan::Ok {
                contact_s_link_data: Some(link_data),
                ..
            },
        ..
    } = plan
    else {
        return None;
    };
    let commands = link_data
        .profile
        .preferences
        .as_ref()
        .and_then(|preferences| preferences.commands.as_ref())
        .map(|commands| {
            commands
                .iter()
                .filter_map(|command| match command {
                    ChatBotCommand::Command { label, keyword, .. } => Some(BotCommand {
                        keyword: keyword.clone(),
                        label: label.clone(),
                    }),
                    _ => None,
                })
                .collect()
        })
        .unwrap_or_default();
    Some(BotProfile {
        name: link_data.profile.display_name.clone(),
        description: link_data.profile.short_descr.clone(),
        photo: link_data.profile.image.clone(),
        commands,
    })
}

/// The text of a message the user received in a direct chat, of any kind of message that has one.
fn received_text(event: &Event, user_id: i64) -> Option<String> {
    let Event::NewChatItems(new_items) = event else {
        return None;
    };
    if new_items.user.user_id != user_id {
        return None;
    }
    new_items.chat_items.iter().find_map(|chat_item| {
        let ChatInfo::Direct { .. } = &chat_item.chat_info else {
            return None;
        };
        let CIContent::RcvMsgContent { msg_content, .. } = &chat_item.chat_item.content else {
            return None;
        };
        text_of(msg_content).map(str::to_owned)
    })
}

/// The text of a message, of any kind of message that has one.
fn text_of(content: &MsgContent) -> Option<&str> {
    match content {
        MsgContent::Chat { text, .. }
        | MsgContent::File { text, .. }
        | MsgContent::Text { text, .. }
        | MsgContent::Link { text, .. }
        | MsgContent::Image { text, .. }
        | MsgContent::Video { text, .. }
        | MsgContent::Voice { text, .. }
        | MsgContent::Report { text, .. }
        | MsgContent::Unknown { text, .. } => Some(text),
        _ => None,
    }
}

/// The text of the welcome message in the link data of a contact address; `None` when there is none, or it
/// has no text (US-C27b).
fn welcome_of(plan: &ConnectionPlan) -> Option<String> {
    let ConnectionPlan::ContactAddress {
        contact_address_plan:
            ContactAddressPlan::Ok {
                contact_s_link_data: Some(link_data),
                ..
            },
        ..
    } = plan
    else {
        return None;
    };
    let text = text_of(link_data.message.as_ref()?)?;
    (!text.is_empty()).then(|| text.to_owned())
}

impl Inbound for SimplexCli {
    async fn test_server(&self, url: &str) -> Option<ServerTest> {
        probe::test_server(&self.uri, url).await
    }

    async fn test_relay(&self, url: &str) -> Option<RelayCheck> {
        probe::test_relay(&self.uri, url).await
    }

    async fn new_visitor(&self) -> Option<Visitor> {
        let created = self
            .session()
            .await?
            .client
            .create_active_user(
                NewUser::builder()
                    .past_timestamp(false)
                    .user_chat_relay(false)
                    .client_service(false)
                    .build(),
            )
            .await;
        match created {
            Ok(created) => Some(Visitor(created.user.user_id)),
            Err(e) => {
                error!("Could not create a user: {e}");
                None
            }
        }
    }

    async fn look_up(&self, visitor: Visitor, address: &str) -> Option<BotAddress> {
        let plan = self
            .session()
            .await?
            .client
            .api_connect_plan(
                ApiConnectPlan::builder()
                    .connect_target(address.to_string())
                    .user_id(visitor.0)
                    .resolve_mode(PlanResolveMode::Unknown)
                    .build(),
            )
            .await;
        match plan {
            Ok(plan) => Some(BotAddress {
                profile: profile_of(&plan.connection_plan),
                welcome_message: welcome_of(&plan.connection_plan),
                link: plan.conn_link.conn_full_link.clone(),
            }),
            Err(e) => {
                error!("Could not look {address} up: {e}");
                None
            }
        }
    }

    async fn connect(&self, visitor: Visitor, link: &str, within: Duration) -> Option<Connection> {
        let asked = self
            .session()
            .await?
            .client
            .api_connect(
                ApiConnect::builder()
                    .prepared_link(CreatedConnLink::builder().conn_full_link(link).build())
                    .user_id(visitor.0)
                    .incognito(true)
                    .build(),
            )
            .await;
        if let Err(e) = asked {
            error!("Could not ask for a contact: {e}");
            return None;
        }
        let connected = self
            .wait_for(within, |event| match event {
                Event::ContactConnected(connected) if connected.user.user_id == visitor.0 => {
                    Some(connected.contact.contact_id)
                }
                _ => None,
            })
            .await?;
        Some(match connected {
            Some(contact_id) => Connection::Accepted(Contact(contact_id)),
            None => Connection::NotAccepted,
        })
    }

    async fn first_message(
        &self,
        visitor: Visitor,
        _contact: Contact,
        within: Duration,
    ) -> Option<FirstMessage> {
        let text = self
            .wait_for(within, |event| received_text(event, visitor.0))
            .await?;
        Some(match text {
            Some(text) => FirstMessage::Wrote(text),
            None => FirstMessage::Silent,
        })
    }

    async fn delete_contact(&self, _visitor: Visitor, contact: Contact) -> Option<()> {
        let deleted = self
            .session()
            .await?
            .client
            .api_delete_chat(
                ChatRef::builder()
                    .chat_id(contact.0)
                    .chat_type(ChatType::Direct)
                    .build(),
                ChatDeleteMode::Full {
                    notify: true,
                    undocumented: Default::default(),
                },
            )
            .await;
        match deleted {
            Ok(_) => Some(()),
            Err(e) => {
                error!("Could not delete the contact {}: {e}", contact.0);
                None
            }
        }
    }
}
