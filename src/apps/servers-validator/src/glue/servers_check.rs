//! `servers_check`'s outbound port, of `simplex`, `geoip`, `info_page` and the database.

use std::sync::Arc;

use servers_check::ports::{Availability, Page, PageOf, Server, ServerCheck};

use super::database::Database;

pub struct ServersCheckGlue<S, G, I> {
    pub simplex: Arc<S>,
    pub geoip: Arc<G>,
    pub info_page: Arc<I>,
    pub database: Arc<Database>,
}

impl<S, G, I> servers_check::ports::Outbound for ServersCheckGlue<S, G, I>
where
    S: simplex::ports::Inbound,
    G: geoip::ports::Inbound,
    I: info_page::ports::Inbound,
{
    async fn test_server(&self, url: &str) -> Option<Availability> {
        self.simplex.test_server(url).await.map(availability)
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

    async fn create_server_check(&self, server_id: &str, check: &ServerCheck) -> Option<()> {
        self.database.create_server_check(server_id, check).await
    }
}

fn availability(availability: simplex::ports::Availability) -> Availability {
    match availability {
        simplex::ports::Availability::Online => Availability::Online,
        simplex::ports::Availability::Offline => Availability::Offline,
    }
}
