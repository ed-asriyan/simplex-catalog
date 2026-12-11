//! The WebSocket API of the SimpleX CLI its app is deployed with: the tests of a server and of a relay, and
//! what a visitor of a bot does (US-B48, US-C24…US-C27, US-D22, US-D23).

mod cli;
pub mod ports;
mod probe;

/// The CLI at `uri` (`ws://<host>:<port>`); `None` when it could not be reached.
pub async fn new(uri: &str) -> Option<impl ports::Inbound> {
    cli::SimplexCli::connect(uri).await
}
