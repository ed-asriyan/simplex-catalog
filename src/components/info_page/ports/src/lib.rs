//! What the web offers.

use std::future::Future;

pub trait Inbound {
    /// Whether the page at `url` answers within 5 seconds with a text that mentions SimpleX, in any case
    /// (US-B50).
    fn available(&self, url: &str) -> impl Future<Output = bool>;
}
