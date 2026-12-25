//! The WebSocket API of the SimpleX CLI its app is deployed with: the tests of a server (with the address for complaints it gives) and of a relay, and
//! what a visitor of a bot does (US-B48, US-B56, US-C24…US-C27, US-D22, US-D23).

mod cli;
mod probe;

pub use simplex_ports as ports;

/// The CLI at `uri` (`ws://<host>:<port>`). It is reached by each function that needs it: one that cannot
/// reach it gives `None`.
pub fn new(uri: &str) -> impl ports::Inbound {
    cli::SimplexCli::new(uri)
}
