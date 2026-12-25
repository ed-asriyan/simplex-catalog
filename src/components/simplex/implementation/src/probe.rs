//! A test of a server or a relay, each over a WebSocket of its own to the CLI: the CLI answers a command with
//! the `corrId` it was sent with, and the events in between are passed by.

use std::time::Duration;

use tungstenite::{Message, connect};

use crate::ports::{Availability, RelayCheck, RelayProfile, ServerTest};

/// Sends `cmd` to the CLI at `uri` and gives its answer; `None` when it could not be asked or did not answer.
async fn ask(uri: &str, cmd: String) -> Option<serde_json::Value> {
    let (mut socket, _response) = connect(uri).ok()?;
    let corr_id = rand::random::<u32>().to_string();
    let message = serde_json::json!({ "corrId": corr_id, "cmd": cmd });
    socket
        .send(Message::Text(message.to_string().into()))
        .ok()?;
    while let Ok(msg) = socket.read() {
        if let Message::Text(text) = msg
            && let Ok(response) = serde_json::from_str::<serde_json::Value>(&text)
            && response["corrId"] == corr_id
        {
            return Some(response);
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    None
}

/// The address for complaints in a server test's answer, as the CLI reports it: `serverInfo` is an `Either` of
/// aeson's, `{"Right": <the information the server sent>}`, or `{"Left": <why it could not be read>}`, and absent
/// when the server sent none (US-B56).
fn complaints_address(resp: &serde_json::Value) -> Option<String> {
    resp["serverInfo"]["Right"]["complaintsContacts"]["simplex"]
        .as_str()
        .map(str::to_string)
}

pub(crate) async fn test_server(uri: &str, url: &str) -> Option<ServerTest> {
    let response = ask(uri, format!("/_server test 1 {}", url.trim())).await?;
    let resp = &response["resp"];
    let answered = resp["type"] == "serverTestResult" && resp["testFailure"].is_null();
    Some(if answered {
        ServerTest {
            availability: Availability::Online,
            complaints_address: complaints_address(resp),
        }
    } else {
        ServerTest {
            availability: Availability::Offline,
            complaints_address: None,
        }
    })
}

pub(crate) async fn test_relay(uri: &str, url: &str) -> Option<RelayCheck> {
    let response = ask(uri, format!("/_relay test 1 {}", url.trim())).await?;
    Some(match response["resp"]["relayProfile"].as_object() {
        Some(relay_profile) => RelayCheck::Online {
            profile: RelayProfile {
                name: relay_profile
                    .get("displayName")
                    .and_then(|v| v.as_str())
                    .unwrap_or_default()
                    .to_string(),
                image: relay_profile
                    .get("image")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string()),
            },
        },
        None => RelayCheck::Offline,
    })
}

#[cfg(test)]
mod tests;
