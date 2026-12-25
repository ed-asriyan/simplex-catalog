//! [US-B56, US-B56b]

use super::*;

// US-B56: a short link of a contact, a channel, a group or a relay, as `https://` or as `simplex:`, is a SimpleX
// address, given back as it was written.
#[test]
fn short_links_of_an_address_are_simplex_addresses() {
    for kind in ["a", "c", "g", "r"] {
        let https = format!("https://smp.example.com/{kind}#7Fq2pXk9LmNbVcXz1QwErTyUiOpAsDfGhJkLzXcVbNm");
        assert_eq!(simplex_address(&https), Some(https.clone()));
        let simplex = format!("simplex:/{kind}#8hAkviMS4lm4hn6oD9xcIM6SsSXtksZYwzGE0U75Bng?h=smp.example.com");
        assert_eq!(simplex_address(&simplex), Some(simplex.clone()));
    }
}

// US-B56: a full link of a contact is a SimpleX address.
#[test]
fn full_links_of_a_contact_are_simplex_addresses() {
    for link in [
        "https://simplex.chat/contact#/?v=2-7&smp=smp%3A%2F%2Fkey%40smp.example.com",
        "simplex:/contact#/?v=2-7&smp=smp%3A%2F%2Fkey%40smp.example.com",
        "https://simplex.chat/contact/#/?v=2-7&smp=smp%3A%2F%2Fkey%40smp.example.com",
    ] {
        assert_eq!(simplex_address(link), Some(link.to_string()), "{link}");
    }
}

// US-B56b: what is no link SimpleX opens to connect to a contact is not a SimpleX address.
#[test]
fn what_is_not_a_link_to_connect_is_not_a_simplex_address() {
    for text in [
        "",
        "   ",
        "complaints@example.com",
        "mailto:complaints@example.com",
        "contact the operator",
        "https://example.com",
        "https://example.com/complaints",
        "https://example.com/#a",
        "http://smp.example.com/a#7Fq2pXk9",
        "javascript:alert(1)//#a",
        "ftp://smp.example.com/a#7Fq2pXk9",
        "simplex://a#7Fq2pXk9",
    ] {
        assert_eq!(simplex_address(text), None, "{text:?}");
    }
}

// US-B56b: an invitation is a link for one connection, and a link with no key has nothing to connect to.
#[test]
fn an_invitation_and_a_link_without_a_key_are_not_simplex_addresses() {
    for text in [
        "simplex:/i#abc/key",
        "https://smp.example.com/i#abc/key",
        "https://smp.example.com/a#",
        "simplex:/a#",
        "simplex:/a",
        "https:///a#key",
    ] {
        assert_eq!(simplex_address(text), None, "{text:?}");
    }
}

// US-B56b: a text with spaces around it or in it is not a link, whatever it holds.
#[test]
fn a_text_with_whitespace_is_not_a_simplex_address() {
    for text in [
        " https://smp.example.com/a#7Fq2pXk9",
        "https://smp.example.com/a#7Fq2pXk9 ",
        "https://smp.example.com/a#7Fq2 pXk9",
        "https://smp.example.com/a#7Fq2\npXk9",
    ] {
        assert_eq!(simplex_address(text), None, "{text:?}");
    }
}
