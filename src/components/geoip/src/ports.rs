//! What the GeoIP database offers.

use std::future::Future;

pub trait Inbound {
    /// The ISO code of the country of `host`, a name, which is resolved to its first address, or an IPv4 or
    /// IPv6 address; `None` when it does not resolve, or the database has no country for it (US-B49).
    fn country(&self, host: &str) -> impl Future<Output = Option<String>>;
}
