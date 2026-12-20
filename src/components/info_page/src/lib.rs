//! Whether a server's info page answers, asked through the gateway's SOCKS proxy, which reaches the clearnet,
//! Tor, I2P and Yggdrasil alike (US-B50).

mod page;

pub use info_page_ports as ports;

/// Pages asked through the SOCKS5 proxy at `socks5_proxy` (`socks5h://<host>:<port>`); an error when it is
/// not a proxy's address.
pub fn new(socks5_proxy: &str) -> Result<impl ports::Inbound, String> {
    page::InfoPage::through(socks5_proxy)
}
