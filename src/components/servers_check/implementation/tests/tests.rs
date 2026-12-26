//! The servers check, through its `Inbound`, on an in-memory fake of its `Outbound`.

use std::cell::RefCell;
use std::collections::{HashMap, HashSet};
use std::rc::Rc;

use servers_check::ports::{
    Availability, Inbound, Outbound, Page, PageOf, Protocol, RunError, Server, ServerProfile, ServerTest,
};

// ---- fakes ----------------------------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq)]
struct Written {
    server_id: String,
    availability: Availability,
}

#[derive(Default)]
struct State {
    /// (is XFTP, id, identity, host)
    servers: Vec<(bool, String, String, String)>,
    unreadable: bool,
    rejects_writes: bool,
    pages_asked: Vec<Page>,
    writes: Vec<Written>,
    rejects_profiles: bool,
    /// The profiles replaced, by server.
    profiles: Vec<(String, ServerProfile)>,
    /// What each url answers, in order; the last answer repeats.
    script: HashMap<String, Vec<Option<ServerTest>>>,
    asked: Vec<String>,
    countries: HashMap<String, String>,
    /// The info pages that answer.
    pages: HashSet<String>,
    countries_asked: Vec<String>,
}

/// The outside of the check: the database, the SimpleX network, the GeoIP database and the web.
#[derive(Clone, Default)]
struct World(Rc<RefCell<State>>);

impl Outbound for World {
    async fn test_server(&self, url: &str) -> Option<ServerTest> {
        let mut state = self.0.borrow_mut();
        let n = state.asked.iter().filter(|u| *u == url).count();
        state.asked.push(url.to_string());
        let answers = state.script.get(url)?;
        answers.get(n).or(answers.last())?.clone()
    }

    async fn country(&self, host: &str) -> Option<String> {
        let mut state = self.0.borrow_mut();
        state.countries_asked.push(host.to_string());
        state.countries.get(host).cloned()
    }

    async fn available(&self, url: &str) -> bool {
        self.0.borrow().pages.contains(url)
    }

    async fn read_servers(&self, page: Page) -> Option<PageOf<Server>> {
        let mut state = self.0.borrow_mut();
        state.pages_asked.push(page);
        if state.unreadable {
            return None;
        }
        let from = (page.number.saturating_sub(1) as usize).saturating_mul(page.size as usize);
        let items = state
            .servers
            .iter()
            .skip(from)
            .take(page.size as usize)
            .map(|(xftp, id, identity, host)| Server {
                id: id.clone(),
                protocol: if *xftp { Protocol::Xftp } else { Protocol::Smp },
                identity: identity.clone(),
                host: host.clone(),
            })
            .collect();
        Some(PageOf {
            items,
            total: state.servers.len() as u32,
        })
    }

    async fn create_server_check(&self, server_id: &str, availability: Availability) -> Option<()> {
        let mut state = self.0.borrow_mut();
        if state.rejects_writes {
            return None;
        }
        state.writes.push(Written {
            server_id: server_id.to_string(),
            availability,
        });
        Some(())
    }

    async fn replace_server_profile(&self, server: &Server, profile: &ServerProfile) -> Option<()> {
        let mut state = self.0.borrow_mut();
        if state.rejects_profiles {
            return None;
        }
        state.profiles.push((server.id.clone(), profile.clone()));
        Some(())
    }
}

impl World {
    fn new() -> Self {
        Self::default()
    }

    fn asked(&self, url: &str) -> usize {
        self.0.borrow().asked.iter().filter(|u| *u == url).count()
    }

    /// A server of the catalog, with what each of its checks answers; its info page is
    /// `https://<host>`, as for a host on the clearnet.
    fn server(
        &self,
        xftp: bool,
        id: &str,
        host: &str,
        tests: &[Option<ServerTest>],
        country: Option<&str>,
        info_page: bool,
    ) {
        self.server_with_page(xftp, id, host, tests, country, info_page.then(|| format!("https://{host}")));
    }

    fn server_with_page(
        &self,
        xftp: bool,
        id: &str,
        host: &str,
        tests: &[Option<ServerTest>],
        country: Option<&str>,
        info_page: Option<String>,
    ) {
        let identity = format!("identity-{id}");
        let scheme = if xftp { "xftp" } else { "smp" };
        let mut state = self.0.borrow_mut();
        state
            .servers
            .push((xftp, id.to_string(), identity.clone(), host.to_string()));
        state
            .script
            .insert(format!("{scheme}://{identity}@{host}"), tests.to_vec());
        if let Some(country) = country {
            state.countries.insert(host.to_string(), country.to_string());
        }
        if let Some(page) = info_page {
            state.pages.insert(page);
        }
    }

    async fn run_result(&self, retry_count: u32) -> Result<(), RunError> {
        servers_check::new(self.clone()).check_servers(retry_count).await
    }

    async fn run(&self, retry_count: u32) {
        assert_eq!(self.run_result(retry_count).await, Ok(()));
    }

    fn writes(&self) -> Vec<Written> {
        let mut writes = self.0.borrow().writes.clone();
        writes.sort_by(|a, b| a.server_id.cmp(&b.server_id));
        writes
    }

    fn profiles(&self) -> Vec<(String, ServerProfile)> {
        let mut profiles = self.0.borrow().profiles.clone();
        profiles.sort_by(|a, b| a.0.cmp(&b.0));
        profiles
    }

    fn countries(&self) -> Vec<String> {
        self.profiles().into_iter().map(|(_, p)| p.country).collect()
    }

    fn info_pages(&self) -> Vec<bool> {
        self.profiles().into_iter().map(|(_, p)| p.info_page_available).collect()
    }

    /// The addresses for complaints replaced, by server; `None` for none.
    fn addresses(&self) -> Vec<(String, Option<String>)> {
        self.profiles()
            .into_iter()
            .filter_map(|(id, p)| p.complaints_address.map(|address| (id, address)))
            .collect()
    }
}

const ONLINE: Option<ServerTest> = Some(ServerTest {
    availability: Availability::Online,
    complaints_address: None,
});
const OFFLINE: Option<ServerTest> = Some(ServerTest {
    availability: Availability::Offline,
    complaints_address: None,
});

/// A test that found the server answering, with `address` as the one it gave for complaints.
fn online_giving(address: &str) -> Option<ServerTest> {
    Some(ServerTest {
        availability: Availability::Online,
        complaints_address: Some(address.to_string()),
    })
}

const SHORT_LINK: &str = "https://smp.example.com/a#7Fq2pXk9LmNbVcXz1QwErTyUiOpAsDfGhJkLzXcVbNm";
const SIMPLEX_LINK: &str = "simplex:/a#8hAkviMS4lm4hn6oD9xcIM6SsSXtksZYwzGE0U75Bng?h=smp.example.com";

// ---- tests ----------------------------------------------------------------------------------------------

// US-B48: the check reads every page of the servers, however many pages the backend has.
#[tokio::test]
async fn every_page_of_the_servers_is_read() {
    let world = World::new();
    let total = 2500;
    for i in 0..total {
        world.server(
            false,
            &format!("s{i:05}"),
            &format!("h{i}.example"),
            &[ONLINE],
            Some("DE"),
            true,
        );
    }

    world.run(1).await;

    let writes = world.writes();
    assert_eq!(writes.len(), total);
    let ids: HashSet<_> = writes.iter().map(|w| w.server_id.clone()).collect();
    assert_eq!(ids.len(), total, "every server is checked once");
    let pages = world.0.borrow().pages_asked.clone();
    assert!(
        pages.iter().all(|p| p.size >= 1 && p.number >= 1),
        "pages count from 1: {pages:?}"
    );
    assert!(pages.iter().any(|p| p.number == 1));
}

// US-B48: an empty catalog is read and nothing is written.
#[tokio::test]
async fn no_servers_write_nothing() {
    let world = World::new();
    world.run(1).await;
    assert!(world.writes().is_empty());
}

// US-B48: when the backend cannot be read, nothing is checked or written.
#[tokio::test]
async fn unreadable_backend_writes_nothing() {
    let world = World::new();
    world.server(false, "a", "a.example", &[ONLINE], Some("DE"), true);
    world.0.borrow_mut().unreadable = true;

    let result = world.run_result(1).await;

    assert_eq!(result, Err(RunError::NotRead));
    assert!(world.writes().is_empty());
    assert!(world.0.borrow().asked.is_empty());
}

// US-B48, US-B49, US-B50: a server that answered is written Online with its country and info page.
#[tokio::test]
async fn online_server_is_written_online_with_country_and_info_page() {
    let world = World::new();
    world.server(false, "a", "a.example", &[ONLINE], Some("DE"), true);

    world.run(2).await;

    assert_eq!(
        world.writes(),
        vec![Written {
            server_id: "a".into(),
            availability: Availability::Online,
        }]
    );
    assert_eq!(
        world.profiles(),
        vec![(
            "a".to_string(),
            ServerProfile {
                country: "DE".into(),
                info_page_available: true,
                complaints_address: Some(None),
            }
        )]
    );
    assert_eq!(
        world.asked("smp://identity-a@a.example"),
        1,
        "an Online answer is not asked again"
    );
}

// US-B48: a SMP server is tested as smp://, an XFTP one as xftp://, by its identity and host.
#[tokio::test]
async fn servers_are_tested_by_their_protocol_identity_and_host() {
    let world = World::new();
    world.server(false, "a", "a.example", &[ONLINE], Some("DE"), false);
    world.server(true, "b", "b.example", &[ONLINE], Some("DE"), false);

    world.run(1).await;

    let mut asked = world.0.borrow().asked.clone();
    asked.sort();
    assert_eq!(
        asked,
        vec!["smp://identity-a@a.example", "xftp://identity-b@b.example"]
    );
}

// US-B48: a server that did not answer, even after the tries, is written Offline.
#[tokio::test]
async fn offline_server_is_written_offline_after_every_try() {
    let world = World::new();
    world.server(false, "a", "a.example", &[OFFLINE], Some("DE"), false);

    world.run(3).await;

    let writes = world.writes();
    assert_eq!(writes.len(), 1);
    assert_eq!(writes[0].availability, Availability::Offline);
    assert_eq!(
        world.asked("smp://identity-a@a.example"),
        4,
        "once, and again 3 times"
    );
}

// US-B48: a server that answers a later try is Online.
#[tokio::test]
async fn server_that_answers_a_later_try_is_written_online() {
    let world = World::new();
    world.server(
        false,
        "a",
        "a.example",
        &[OFFLINE, OFFLINE, ONLINE],
        Some("DE"),
        false,
    );

    world.run(3).await;

    assert_eq!(world.writes()[0].availability, Availability::Online);
    assert_eq!(world.asked("smp://identity-a@a.example"), 3);
}

// US-B48: with no tries again, the server is still tested once.
#[tokio::test]
async fn with_no_retries_a_server_is_tested_once() {
    let world = World::new();
    world.server(false, "a", "a.example", &[OFFLINE], Some("DE"), false);

    world.run(0).await;

    assert_eq!(world.asked("smp://identity-a@a.example"), 1);
    assert_eq!(world.writes()[0].availability, Availability::Offline);
}

// US-B48: a test that could not be asked is asked again up to `retry_count` times, and then nothing is written
// of that server; the others are checked all the same.
#[tokio::test]
async fn test_that_cannot_be_asked_is_asked_again_and_then_nothing_is_written() {
    let world = World::new();
    world.server(false, "a", "a.example", &[None], Some("DE"), true);
    world.server(false, "b", "b.example", &[ONLINE], Some("DE"), true);

    world.run(3).await;

    assert_eq!(
        world.asked("smp://identity-a@a.example"),
        4,
        "once, and again 3 times"
    );
    let writes = world.writes();
    assert_eq!(writes.len(), 1);
    assert_eq!(writes[0].server_id, "b");
}

// US-B48: a test that could not be asked once and then is answered is written as it answered.
#[tokio::test]
async fn test_that_cannot_be_asked_once_is_asked_again() {
    let world = World::new();
    world.server(false, "a", "a.example", &[None, ONLINE], Some("DE"), true);

    world.run(2).await;

    assert_eq!(world.asked("smp://identity-a@a.example"), 2);
    assert_eq!(world.writes()[0].availability, Availability::Online);
}

// US-B49: a server whose host has no country has nothing written.
#[tokio::test]
async fn server_with_no_country_has_nothing_written() {
    let world = World::new();
    world.server(false, "a", "a.example", &[ONLINE], None, true);
    world.server(false, "b", "b.example", &[ONLINE], Some("JP"), true);

    world.run(1).await;

    let writes = world.writes();
    assert_eq!(writes.len(), 1);
    assert_eq!(writes[0].server_id, "b");
    assert_eq!(world.countries(), vec!["JP"]);
}

// US-B49: a host on Tor, I2P or Yggdrasil has that network as its location, and no country is looked up.
#[tokio::test]
async fn hidden_network_location_is_written_as_given() {
    let world = World::new();
    world.server(false, "a", "a.onion", &[ONLINE], None, false);
    world.server(true, "b", "b.b32.i2p:443", &[ONLINE], None, false);
    world.server(false, "c", "c.ygg", &[ONLINE], None, false);
    world.server(false, "d", "[200:abcd::1]:5223", &[ONLINE], None, false);

    world.run(1).await;

    assert_eq!(world.countries(), vec!["TOR", "I2P", "YGGDRASIL", "YGGDRASIL"]);
    assert!(world.0.borrow().countries_asked.is_empty());
}

// US-B49: a host on the clearnet is looked up by its name or address, without its port.
#[tokio::test]
async fn clearnet_country_is_looked_up_without_the_port() {
    let world = World::new();
    world.server(false, "a", "a.example:5223", &[ONLINE], None, false);
    world.0.borrow_mut().countries.insert("a.example".into(), "JP".into());
    world.server(false, "b", "[2001:db8::1]:443", &[ONLINE], None, false);
    world.0.borrow_mut().countries.insert("2001:db8::1".into(), "BR".into());

    world.run(1).await;

    assert_eq!(world.countries(), vec!["JP", "BR"]);
}

// US-B50: the info page is asked by `https` on the clearnet and by `http` on an overlay network, with the
// host's port, an IPv6 address in brackets.
#[tokio::test]
async fn info_page_is_asked_by_the_scheme_of_the_hosts_network() {
    let world = World::new();
    world.server_with_page(false, "a", "a.example:8443", &[ONLINE], None, Some("https://a.example:8443".into()));
    world.0.borrow_mut().countries.insert("a.example".into(), "DE".into());
    world.server_with_page(false, "b", "b.onion", &[ONLINE], None, Some("http://b.onion".into()));
    world.server_with_page(false, "c", "[200:abcd::1]:5223", &[ONLINE], None, Some("http://[200:abcd::1]:5223".into()));

    world.run(1).await;

    assert_eq!(world.info_pages(), vec![true, true, true]);
}

// US-B50: the info page is written as available or not, per host, and does not keep the check from being written.
#[tokio::test]
async fn info_page_is_written_per_server() {
    let world = World::new();
    world.server(false, "a", "a.example", &[ONLINE], Some("DE"), true);
    world.server(false, "b", "b.example", &[ONLINE], Some("DE"), false);

    world.run(1).await;

    assert_eq!(world.writes().len(), 2);
    assert_eq!(world.info_pages(), vec![true, false]);
}

// US-B50: an offline server's info page is still looked at.
#[tokio::test]
async fn offline_server_still_has_its_info_page_checked() {
    let world = World::new();
    world.server(false, "a", "a.example", &[OFFLINE], Some("DE"), true);

    world.run(1).await;

    assert_eq!(world.writes()[0].availability, Availability::Offline);
    assert_eq!(world.info_pages(), vec![true]);
}

// US-B48: a check the backend did not take does not stop the others from being checked.
#[tokio::test]
async fn rejected_write_does_not_stop_the_run() {
    let world = World::new();
    world.server(false, "a", "a.example", &[ONLINE], Some("DE"), true);
    world.server(false, "b", "b.example", &[ONLINE], Some("DE"), true);
    world.0.borrow_mut().rejects_writes = true;

    let result = world.run_result(1).await;

    assert_eq!(result, Err(RunError::NotWritten));
    assert_eq!(world.asked("smp://identity-a@a.example"), 1);
    assert_eq!(world.asked("smp://identity-b@b.example"), 1);
}

// US-B56: a server found answering with a SimpleX address for complaints has it replaced by that address, as it
// gave it, whichever form of link it is.
#[tokio::test]
async fn address_for_complaints_that_is_a_simplex_address_replaces_the_servers() {
    let world = World::new();
    world.server(false, "a", "a.example", &[online_giving(SHORT_LINK)], Some("DE"), false);
    world.server(false, "b", "b.example", &[online_giving(SIMPLEX_LINK)], Some("DE"), false);

    world.run(1).await;

    assert_eq!(
        world.addresses(),
        vec![
            ("a".to_string(), Some(SHORT_LINK.to_string())),
            ("b".to_string(), Some(SIMPLEX_LINK.to_string())),
        ]
    );
}

// US-B56: the address is the one of the test that answered, when an earlier try did not.
#[tokio::test]
async fn address_for_complaints_is_the_one_of_the_try_that_answered() {
    let world = World::new();
    world.server(false, "a", "a.example", &[OFFLINE, online_giving(SHORT_LINK)], Some("DE"), false);

    world.run(2).await;

    assert_eq!(world.writes()[0].availability, Availability::Online);
    assert_eq!(world.addresses(), vec![("a".to_string(), Some(SHORT_LINK.to_string()))]);
}

// US-B56b: a server found answering with no address for complaints has its own replaced by none.
#[tokio::test]
async fn no_address_for_complaints_replaces_the_servers_by_none() {
    let world = World::new();
    world.server(false, "a", "a.example", &[ONLINE], Some("DE"), false);

    world.run(1).await;

    assert_eq!(world.addresses(), vec![("a".to_string(), None)]);
}

// US-B56b: an address that is not a SimpleX address is the same case as none: an email address, a web page,
// plain text, an invitation link, a SimpleX link of no kind of address, an empty text.
#[tokio::test]
async fn address_for_complaints_that_is_not_a_simplex_address_replaces_the_servers_by_none() {
    let world = World::new();
    let given = [
        "complaints@example.com",
        "mailto:complaints@example.com",
        "https://example.com/complaints",
        "javascript:alert(1)#a",
        "write to the operator",
        "simplex:/i#abc",
        "https://smp.example.com/a#",
        "",
    ];
    for (i, address) in given.iter().enumerate() {
        world.server(false, &format!("s{i}"), &format!("h{i}.example"), &[online_giving(address)], Some("DE"), false);
    }

    world.run(1).await;

    let addresses = world.addresses();
    assert_eq!(addresses.len(), given.len());
    for (server_id, address) in addresses {
        assert_eq!(address, None, "{server_id}");
    }
}

// US-B56c: a server found not answering keeps the address it has, whatever the test gives.
#[tokio::test]
async fn server_not_answering_keeps_its_address_for_complaints() {
    let world = World::new();
    let offline_giving = Some(ServerTest {
        availability: Availability::Offline,
        complaints_address: Some(SHORT_LINK.to_string()),
    });
    world.server(false, "a", "a.example", &[OFFLINE], Some("DE"), false);
    world.server(false, "b", "b.example", &[offline_giving], Some("DE"), false);

    world.run(1).await;

    assert!(world.writes().iter().all(|w| w.availability == Availability::Offline));
    assert!(world.addresses().is_empty());
    assert_eq!(world.countries(), vec!["DE", "DE"], "the rest of the profile is replaced");
}

// US-B49, US-B50, US-B56: a profile the backend did not take fails the run; the check of the server is written all the same, and
// the others are checked.
#[tokio::test]
async fn rejected_profile_fails_the_run_and_keeps_the_checks() {
    let world = World::new();
    world.server(false, "a", "a.example", &[online_giving(SHORT_LINK)], Some("DE"), false);
    world.server(false, "b", "b.example", &[online_giving(SHORT_LINK)], Some("DE"), false);
    world.0.borrow_mut().rejects_profiles = true;

    let result = world.run_result(1).await;

    assert_eq!(result, Err(RunError::NotWritten));
    assert_eq!(world.writes().len(), 2);
}
