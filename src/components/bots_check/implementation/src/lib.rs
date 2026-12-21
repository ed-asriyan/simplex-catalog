//! Checks every approved bot the catalog lists, as a visitor of its own: its profile, whether it accepts a
//! contact, and what it writes first (US-C22…US-C28).

use std::time::Duration;

mod check;

pub use bots_check_ports as ports;

/// The check, over what it needs from outside; a bot is given `time_limit` to accept a contact, and then to
/// write its first message.
pub fn new<O: ports::Outbound>(outbound: O, time_limit: Duration) -> impl ports::Inbound {
    check::BotsCheck::new(outbound, time_limit)
}
