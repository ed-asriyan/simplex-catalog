//! [US-B56]

use serde_json::json;

use super::*;

// US-B56: the address for complaints is the SimpleX address in the information a server answered with, as the
// CLI reports it: `serverInfo` is `{"Right": <information>}`.
#[test]
fn the_address_is_the_simplex_one_of_the_complaints_contacts() {
    let resp = json!({
        "type": "serverTestResult",
        "serverInfo": { "Right": {
            "sourceCode": "https://github.com/simplex-chat/simplexmq",
            "adminContacts": { "simplex": "https://smp.example.com/a#admin" },
            "complaintsContacts": {
                "simplex": "https://smp.example.com/a#complaints",
                "email": "complaints@example.com"
            }
        }}
    });

    assert_eq!(
        complaints_address(&resp).as_deref(),
        Some("https://smp.example.com/a#complaints")
    );
}

// US-B56b: a server that sent no information, one whose information could not be read, one that gives no
// complaints contacts and one that gives them without a SimpleX address have none.
#[test]
fn there_is_no_address_where_the_information_gives_none() {
    for resp in [
        json!({ "type": "serverTestResult" }),
        json!({ "type": "serverTestResult", "serverInfo": null }),
        json!({ "type": "serverTestResult", "serverInfo": { "Left": "bad information" } }),
        json!({ "type": "serverTestResult", "serverInfo": { "Right": { "sourceCode": "x" } } }),
        json!({ "type": "serverTestResult", "serverInfo": { "Right": {
            "sourceCode": "x",
            "complaintsContacts": { "email": "complaints@example.com" }
        }}}),
    ] {
        assert_eq!(complaints_address(&resp), None, "{resp}");
    }
}
