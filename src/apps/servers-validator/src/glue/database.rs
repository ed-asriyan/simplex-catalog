//! The half of the glue to the database that is in this app: each function is one request to PostgREST, with
//! the secret key, and gives what it answered in `servers_check`'s values. In a dry run a write is logged and
//! not sent.
//!
//! PostgREST gives a page by `Range`, and how many rows there are in all in `Content-Range` when asked for
//! the exact count. A check is only ever inserted: no role may change or delete one.

use log::info;
use postgrest::Postgrest;
use serde::{Deserialize, Serialize};
use servers_check::ports::{Availability, Page, PageOf, Protocol, Server, ServerCheck};

#[derive(Deserialize, Debug)]
struct HostRow {
    host: String,
}

#[derive(Deserialize, Debug)]
struct IdentityRow {
    identity: String,
}

#[derive(Deserialize, Debug)]
struct ServerRow {
    uuid: String,
    protocol: i64,
    server_identities: IdentityRow,
    server_hosts: HostRow,
}

#[derive(Serialize, Debug)]
struct ServerComplaintsAddressRow<'a> {
    complaints_address: Option<&'a str>,
}

#[derive(Serialize, Debug)]
struct ServerStatusRow<'a> {
    server_uuid: &'a str,
    status: bool,
    country: &'a str,
    info_page_available: bool,
}

pub struct Database {
    client: Postgrest,
    dry: bool,
}

impl Database {
    pub fn new(url: &str, key: &str, dry: bool) -> Self {
        let client = Postgrest::new(url)
            .insert_header("apikey", key)
            .insert_header("Authorization", format!("Bearer {key}"));
        Self { client, dry }
    }

    /// One page of the servers, oldest first; a server of a protocol other than SMP's (1) and XFTP's (2) is
    /// left out.
    pub async fn read_servers(&self, page: Page) -> Option<PageOf<Server>> {
        if page.size == 0 || page.number == 0 {
            return None;
        }
        let low = (page.number as usize - 1).checked_mul(page.size as usize)?;
        let high = low.checked_add(page.size as usize - 1)?;
        let response = self
            .client
            .from("servers")
            .select("uuid,protocol,server_identities(identity),server_hosts(host)")
            .order("created_at.asc,uuid.asc")
            // exact_count() sets the Range header to 0-0 for its own sake: the page's range must come after it.
            .exact_count()
            .range(low, high)
            .execute()
            .await
            .ok()?;
        if !response.status().is_success() {
            return None;
        }
        let total = response
            .headers()
            .get("content-range")?
            .to_str()
            .ok()?
            .rsplit('/')
            .next()?
            .parse::<u32>()
            .ok()?;
        let rows = serde_json::from_str::<Vec<ServerRow>>(&response.text().await.ok()?).ok()?;
        let items = rows
            .into_iter()
            .filter_map(|row| {
                let protocol = match row.protocol {
                    1 => Protocol::Smp,
                    2 => Protocol::Xftp,
                    _ => return None,
                };
                Some(Server {
                    id: row.uuid,
                    protocol,
                    identity: row.server_identities.identity,
                    host: row.server_hosts.host,
                })
            })
            .collect();
        Some(PageOf { items, total })
    }

    /// Sets the server's address for complaints, or clears it; a check does not touch it.
    pub async fn replace_server_complaints_address(
        &self,
        server_id: &str,
        address: Option<&str>,
    ) -> Option<()> {
        let row = ServerComplaintsAddressRow {
            complaints_address: address,
        };
        if self.dry {
            info!("Dry run: would set the complaints address of the server {server_id} to {row:?}");
            return Some(());
        }
        info!("Setting the complaints address of the server {server_id} to {row:?}");
        let response = self
            .client
            .from("servers")
            .eq("uuid", server_id)
            .update(serde_json::to_string(&row).ok()?)
            .execute()
            .await
            .ok()?;
        response.status().is_success().then_some(())
    }

    pub async fn create_server_check(&self, server_id: &str, check: &ServerCheck) -> Option<()> {
        let row = ServerStatusRow {
            server_uuid: server_id,
            status: check.availability == Availability::Online,
            country: &check.country,
            info_page_available: check.info_page_available,
        };
        if self.dry {
            info!("Dry run: would add the server status {row:?}");
            return Some(());
        }
        info!("Adding the server status {row:?}");
        let response = self
            .client
            .from("server_statuses")
            .insert(serde_json::to_string(&[&row]).ok()?)
            .execute()
            .await
            .ok()?;
        response.status().is_success().then_some(())
    }
}
