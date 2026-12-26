//! `servers_check`'s outbound port, of `simplex`, `geoip`, `info_page` and the database.

use std::sync::Arc;

use servers_check_ports::{Availability, HostCheck, Page, PageOf, Server, ServerTest};

use super::database::Database;

pub struct ServersCheckGlue<S, G, I> {
    pub simplex: Arc<S>,
    pub geoip: Arc<G>,
    pub info_page: Arc<I>,
    pub database: Arc<Database>,
}

impl<S, G, I> servers_check_ports::Outbound for ServersCheckGlue<S, G, I>
where
    S: simplex_ports::Inbound,
    G: geoip_ports::Inbound,
    I: info_page_ports::Inbound,
{
    async fn test_server(&self, url: &str) -> Option<ServerTest> {
        self.simplex.test_server(url).await.map(server_test)
    }

    async fn country(&self, host: &str) -> Option<String> {
        self.geoip.country(host).await
    }

    async fn available(&self, url: &str) -> bool {
        self.info_page.available(url).await
    }

    async fn read_servers(&self, page: Page) -> Option<PageOf<Server>> {
        self.database.read_servers(page).await
    }

    async fn create_server_check(&self, server_id: &str, availability: Availability) -> Option<()> {
        self.database.create_server_check(server_id, availability).await
    }

    async fn replace_host_check(&self, host: &str, check: &HostCheck) -> Option<()> {
        self.database.replace_host_check(host, check).await
    }

    async fn replace_complaints_address(&self, server_id: &str, address: Option<&str>) -> Option<()> {
        self.database.replace_complaints_address(server_id, address).await
    }
}

fn server_test(
    simplex_ports::ServerTest {
        availability,
        complaints_address,
    }: simplex_ports::ServerTest,
) -> ServerTest {
    ServerTest {
        availability: availability_of(availability),
        complaints_address,
    }
}

fn availability_of(availability: simplex_ports::Availability) -> Availability {
    match availability {
        simplex_ports::Availability::Online => Availability::Online,
        simplex_ports::Availability::Offline => Availability::Offline,
    }
}
