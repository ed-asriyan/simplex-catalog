//! The kind of network a server's host is on, read from the host as its address names it (US-B49, US-B50): a
//! host on Tor, I2P or Yggdrasil has that network as its location, and its info page is asked over `http`, as
//! the overlay already encrypts it; a host on the clearnet has a country, and its info page is asked over
//! `https`.

use std::net::{IpAddr, Ipv6Addr, SocketAddr};

pub(crate) enum Type {
    Clearnet,
    Onion,
    I2p,
    Yggdrasil,
}

pub(crate) struct Host {
    pub domain_type: Type,
    pub value: String,
    pub port: Option<u16>,
}

fn is_onion(host: &str) -> bool {
    host.ends_with(".onion")
}

fn is_i2p(host: &str) -> bool {
    host.ends_with(".i2p")
}

// Alfis zones: names in them resolve to Yggdrasil addresses only.
// Keep in sync with YGG_ZONES in the servers validator's gateway/proxy.py.
const YGGDRASIL_ZONES: &[&str] = &[
    "ygg", "anon", "btn", "conf", "index", "merch", "mirror", "mob", "screen", "srv",
];

fn is_yggdrasil_domain(host: &str) -> bool {
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    match host.rsplit_once('.') {
        Some((_, tld)) => YGGDRASIL_ZONES.contains(&tld),
        None => false,
    }
}

fn is_yggdrasil(ip: &IpAddr) -> bool {
    if let IpAddr::V6(v6) = ip {
        let s = v6.segments()[0];
        s & 0xfe00 == 0x0200
    } else {
        false
    }
}

fn get_host_from_authority(authority: &str) -> &str {
    if authority.starts_with('[') {
        // [ipv6] or [ipv6]:port
        authority
            .find(']')
            .map(|i| &authority[1..i])
            .unwrap_or(authority)
    } else if authority.bytes().filter(|&b| b == b':').count() > 1 {
        // bare IPv6: 2001:db8::1
        authority
    } else {
        // domain, domain:port, or ipv4:port
        authority.split(':').next().unwrap_or(authority)
    }
}

fn get_port_from_authority(authority: &str) -> Option<u16> {
    if authority.starts_with('[') {
        // [ipv6]:port or [ipv6]
        let close = authority.find(']')?;
        let after = &authority[close + 1..];
        if let Some(port_str) = after.strip_prefix(':') {
            return port_str.parse::<u16>().ok();
        }
        return None;
    }
    if authority.bytes().filter(|&b| b == b':').count() > 1 {
        // bare IPv6 (no port)
        return None;
    }
    // domain:port or ipv4:port
    authority
        .rsplit_once(':')
        .and_then(|(_, p)| p.parse::<u16>().ok())
}

fn get_ip_from_authority(authority: &str) -> Option<IpAddr> {
    // [ipv6]:port or ipv4:port
    if let Ok(sa) = authority.parse::<SocketAddr>() {
        return Some(sa.ip());
    }
    // bare ipv4 or bare ipv6
    if let Ok(ip) = authority.parse::<IpAddr>() {
        return Some(ip);
    }
    // [ipv6] without port
    if authority.starts_with('[') && authority.ends_with(']') {
        return authority[1..authority.len() - 1].parse::<IpAddr>().ok();
    }
    None
}

pub(crate) fn parse_origin(authority: &str) -> Host {
    let host = get_host_from_authority(authority);
    let port = get_port_from_authority(authority);

    if is_onion(host) {
        return Host {
            domain_type: Type::Onion,
            value: host.to_string(),
            port,
        };
    }

    if is_i2p(host) {
        return Host {
            domain_type: Type::I2p,
            value: host.to_string(),
            port,
        };
    }

    if is_yggdrasil_domain(host) {
        return Host {
            domain_type: Type::Yggdrasil,
            value: host.to_string(),
            port,
        };
    }

    if let Some(ip) = get_ip_from_authority(authority) {
        let domain_type = if is_yggdrasil(&ip) {
            Type::Yggdrasil
        } else {
            Type::Clearnet
        };
        return Host {
            domain_type,
            value: ip.to_string(),
            port,
        };
    }

    Host {
        domain_type: Type::Clearnet,
        value: host.to_string(),
        port,
    }
}


impl Host {
    /// The location of a host on an overlay network; `None` for one on the clearnet, which has a country.
    pub(crate) fn overlay(&self) -> Option<&'static str> {
        match self.domain_type {
            Type::Clearnet => None,
            Type::Onion => Some("TOR"),
            Type::I2p => Some("I2P"),
            Type::Yggdrasil => Some("YGGDRASIL"),
        }
    }

    /// The address of the host's info page: `https` on the clearnet, `http` on an overlay network, an IPv6
    /// address in brackets (RFC 3986, section 3.2.2).
    pub(crate) fn info_page(&self) -> String {
        let scheme = match self.domain_type {
            Type::Clearnet => "https",
            _ => "http",
        };
        let host = if self.value.parse::<Ipv6Addr>().is_ok() {
            format!("[{}]", self.value)
        } else {
            self.value.clone()
        };
        match self.port {
            Some(port) => format!("{scheme}://{host}:{port}"),
            None => format!("{scheme}://{host}"),
        }
    }
}

#[cfg(test)]
mod tests;
