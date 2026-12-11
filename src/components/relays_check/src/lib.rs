//! Checks every relay the catalog lists, and keeps the name and image it answers with (US-D22…US-D24).

mod check;
pub mod ports;

/// The check, over what it needs from outside.
pub fn new<O: ports::Outbound>(outbound: O) -> impl ports::Inbound {
    check::RelaysCheck::new(outbound)
}
