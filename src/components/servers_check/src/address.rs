//! Which text a server gives for complaints is a SimpleX address (US-B56, US-B56b).
//!
//! A server's operator writes the address in its configuration and the server sends it on in its information;
//! another implementation of a server may send anything. An address the catalog shows is a link SimpleX opens
//! to connect to a contact, a channel, a group or a relay: either a short link, `simplex:/<kind>#<key>` or
//! `https://<host>/<kind>#<key>` with `<kind>` one of `a`, `c`, `g`, `r` (an invitation, `i`, is a link for one
//! connection and is not an address), or a full one, `simplex:/contact#/?…` or `https://<host>/contact#/?…`.

/// The short links' kinds: a contact, a channel, a group, a relay.
const SHORT_KINDS: [&str; 4] = ["a", "c", "g", "r"];

/// `text` as it stands when it is a SimpleX address, `None` otherwise.
pub(crate) fn simplex_address(text: &str) -> Option<String> {
    if text.is_empty()
        || text != text.trim()
        || text.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        return None;
    }
    let (location, fragment) = text.split_once('#')?;
    if fragment.is_empty() {
        return None;
    }
    let path = match location.strip_prefix("simplex:/") {
        Some(path) => path,
        None => {
            let (host, path) = location.strip_prefix("https://")?.split_once('/')?;
            if host.is_empty() {
                return None;
            }
            path
        }
    };
    let kind = path.trim_end_matches('/');
    (SHORT_KINDS.contains(&kind) || kind == "contact").then(|| text.to_string())
}

#[cfg(test)]
mod tests;
