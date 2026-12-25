//! Checks every server the catalog lists: its test, its location and its info page and the address it gives for complaints (US-B48…US-B51, US-B56).

mod address;
mod check;
mod host;

pub use servers_check_ports as ports;

/// The check, over what it needs from outside.
pub fn new<O: ports::Outbound>(outbound: O) -> impl ports::Inbound {
    check::ServersCheck::new(outbound)
}
