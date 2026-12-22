//! Checks every server the catalog lists: its test, its location and its info page (US-B48…US-B51).

mod check;
mod host;

pub use servers_check_ports as ports;

/// The check, over what it needs from outside.
pub fn new<O: ports::Outbound>(outbound: O) -> impl ports::Inbound {
    check::ServersCheck::new(outbound)
}
