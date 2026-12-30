//! A server's address for complaints is replaced only when the server answered, so one that does not keeps the last
//! it gave (US-B56c), and only by a SimpleX address or none (US-B56, US-B56b).
//! A check is written only when the server's test was answered and its host has a location; a test that could
//! not be asked is asked again, like one that failed, and writes nothing if it never is. The servers are
//! checked in a random order, so that a server late in the list is not always the one a long run reaches last.

use log::{error, info};
use rand::seq::SliceRandom;

use crate::address::simplex_address;
use crate::host::parse_origin;
use crate::ports::{
    Availability, Inbound, Outbound, Page, Protocol, RunError, Server, ServerProfile, ServerTest,
};

/// The servers asked for at once; PostgREST gives 1000 rows at most.
const PAGE_SIZE: u32 = 1000;

pub(crate) struct ServersCheck<O: Outbound> {
    outbound: O,
}

impl<O: Outbound> ServersCheck<O> {
    pub(crate) fn new(outbound: O) -> Self {
        Self { outbound }
    }

    /// Every server of the catalog; `None` when a page could not be read, so that no list is cut short.
    async fn read_all_servers(&self) -> Option<Vec<Server>> {
        let mut servers = Vec::new();
        let mut number = 1;
        loop {
            let page = self
                .outbound
                .read_servers(Page {
                    size: PAGE_SIZE,
                    number,
                })
                .await?;
            servers.extend(page.items);
            if u64::from(number) * u64::from(PAGE_SIZE) >= u64::from(page.total) {
                return Some(servers);
            }
            number += 1;
        }
    }

    /// The test's answer: asked once, and again up to `retry_count` times while it is not Online.
    async fn test_server(&self, url: &str, retry_count: u32) -> Option<ServerTest> {
        let mut answer = None;
        for attempt in 0..=retry_count {
            if attempt > 0 {
                info!("Server check failed for {url}. Retrying... (attempt {attempt}/{retry_count})");
            }
            answer = self.outbound.test_server(url).await;
            if answer
                .as_ref()
                .is_some_and(|test| test.availability == Availability::Online)
            {
                break;
            }
        }
        answer
    }

    async fn check_server(&self, server: &Server, retry_count: u32) -> Result<(), RunError> {
        let authority = authority(server);
        let url = server_url(server, &authority);
        info!("Checking server status: {url}");
        let Some(ServerTest {
            availability,
            complaints_address,
        }) = self.test_server(&url, retry_count).await
        else {
            error!("Could not test server {url}");
            return Ok(());
        };
        info!("Server check result: {availability:?}");

        let host = parse_origin(&authority);
        let country = match host.overlay() {
            Some(overlay) => Some(overlay.to_string()),
            None => self.outbound.country(&host.value).await,
        };
        let info_page_available = self.outbound.available(&host.info_page()).await;
        let Some(country) = country else {
            error!("No location found for {}; nothing is written", server.host);
            return Ok(());
        };

        if self
            .outbound
            .create_server_check(&server.id, availability)
            .await
            .is_none()
        {
            error!("Could not write the check of server {url}");
            return Err(RunError::NotWritten);
        }

        let profile = ServerProfile {
            country,
            info_page_available,
            complaints_address: (availability == Availability::Online)
                .then(|| complaints_address.as_deref().and_then(simplex_address)),
        };
        if self
            .outbound
            .replace_server_profile(server, &profile)
            .await
            .is_none()
        {
            error!("Could not write the profile of server {url}");
            return Err(RunError::NotWritten);
        }
        Ok(())
    }
}

impl<O: Outbound> Inbound for ServersCheck<O> {
    async fn check_servers(&self, retry_count: u32) -> Result<(), RunError> {
        let Some(mut servers) = self.read_all_servers().await else {
            error!("Failed to retrieve servers from the database");
            return Err(RunError::NotRead);
        };
        servers.shuffle(&mut rand::rng());
        let mut result = Ok(());
        for server in &servers {
            if let Err(error) = self.check_server(server, retry_count).await {
                result = Err(error);
            }
        }
        result
    }
}

/// The server's host, with `:<port>` after it when the port is not the default of its protocol, which the
/// database keeps as none (US-B44).
fn authority(server: &Server) -> String {
    match server.port {
        Some(port) => format!("{}:{port}", server.host),
        None => server.host.clone(),
    }
}

/// The address a server is tested by: its protocol, its identity, its host and its port, when it has one.
fn server_url(server: &Server, authority: &str) -> String {
    let scheme = match server.protocol {
        Protocol::Smp => "smp",
        Protocol::Xftp => "xftp",
    };
    format!("{scheme}://{}@{authority}", server.identity)
}
