//! [US-B49, US-B50]

use super::*;

#[test]
fn test_domain_no_port() {
    let h = parse_origin("example.com");
    assert_eq!(h.value, "example.com");
    assert_eq!(h.port, None);
}

#[test]
fn test_domain_with_port() {
    let h = parse_origin("example.com:8443");
    assert_eq!(h.value, "example.com");
    assert_eq!(h.port, Some(8443));
}

#[test]
fn test_ipv4_no_port() {
    let h = parse_origin("1.2.3.4");
    assert_eq!(h.value, "1.2.3.4");
    assert_eq!(h.port, None);
}

#[test]
fn test_ipv4_with_port() {
    let h = parse_origin("1.2.3.4:8443");
    assert_eq!(h.value, "1.2.3.4");
    assert_eq!(h.port, Some(8443));
}

#[test]
fn test_ipv6_bare() {
    let h = parse_origin("2001:db8::1");
    assert_eq!(h.value, "2001:db8::1");
    assert_eq!(h.port, None);
}

#[test]
fn test_ipv6_bracketed_no_port() {
    let h = parse_origin("[2001:db8::1]");
    assert_eq!(h.value, "2001:db8::1");
    assert_eq!(h.port, None);
}

#[test]
fn test_ipv6_bracketed_with_port() {
    let h = parse_origin("[2001:db8::1]:8443");
    assert_eq!(h.value, "2001:db8::1");
    assert_eq!(h.port, Some(8443));
}

#[test]
fn test_onion_no_port() {
    let h = parse_origin("abc.onion");
    assert_eq!(h.value, "abc.onion");
    assert_eq!(h.port, None);
}

#[test]
fn test_onion_with_port() {
    let h = parse_origin("abc.onion:9000");
    assert_eq!(h.value, "abc.onion");
    assert_eq!(h.port, Some(9000));
}

#[test]
fn test_i2p_no_port() {
    let h = parse_origin("abc.b32.i2p");
    assert_eq!(h.value, "abc.b32.i2p");
    assert_eq!(h.port, None);
    assert!(matches!(h.domain_type, Type::I2p));
}

#[test]
fn test_i2p_with_port() {
    let h = parse_origin("abc.b32.i2p:443");
    assert_eq!(h.value, "abc.b32.i2p");
    assert_eq!(h.port, Some(443));
    assert!(matches!(h.domain_type, Type::I2p));
}

#[test]
fn test_ygg_domain_no_port() {
    let h = parse_origin("smp1.asriyan.ygg");
    assert_eq!(h.value, "smp1.asriyan.ygg");
    assert_eq!(h.port, None);
    assert!(matches!(h.domain_type, Type::Yggdrasil));
}

#[test]
fn test_ygg_domain_with_port() {
    let h = parse_origin("xftp2.asriyan.ygg:443");
    assert_eq!(h.value, "xftp2.asriyan.ygg");
    assert_eq!(h.port, Some(443));
    assert!(matches!(h.domain_type, Type::Yggdrasil));
}

#[test]
fn test_ygg_ip() {
    let h = parse_origin("[21e:a51c:885b:7db0:166e:927:98cd:d186]:5223");
    assert_eq!(h.port, Some(5223));
    assert!(matches!(h.domain_type, Type::Yggdrasil));
}

#[test]
fn test_clearnet_domain_type() {
    for d in ["smp6.simplex.im", "xftp4.asriyan.me:8443", "ygg.example.com"] {
        assert!(matches!(parse_origin(d).domain_type, Type::Clearnet), "{d}");
    }
}

#[test]
fn test_onion_domain_type() {
    let h = parse_origin("ogtwfxyi3h2h5weftjjpjmxclhb5ugufa5rcyrmg7j4xlch7qsr5nuqd.onion");
    assert!(matches!(h.domain_type, Type::Onion));
}

#[test]
fn test_ipv6_url_is_bracketed() {
    assert_eq!(
        parse_origin("[21e:a51c:885b:7db0:166e:927:98cd:d186]:5223").info_page(),
        "http://[21e:a51c:885b:7db0:166e:927:98cd:d186]:5223"
    );
    assert_eq!(parse_origin("2001:db8::1").info_page(), "https://[2001:db8::1]");
}

#[test]
fn test_info_page_scheme() {
    assert_eq!(
        parse_origin("xftp4.asriyan.me:8443").info_page(),
        "https://xftp4.asriyan.me:8443"
    );
    assert_eq!(parse_origin("smp1.asriyan.ygg").info_page(), "http://smp1.asriyan.ygg");
    assert_eq!(parse_origin("abc.onion:80").info_page(), "http://abc.onion:80");
    assert_eq!(parse_origin("1.2.3.4:80").info_page(), "https://1.2.3.4:80");
}

#[test]
fn test_overlay_location() {
    assert_eq!(parse_origin("abc.onion").overlay(), Some("TOR"));
    assert_eq!(parse_origin("abc.b32.i2p").overlay(), Some("I2P"));
    assert_eq!(parse_origin("smp1.asriyan.ygg").overlay(), Some("YGGDRASIL"));
    assert_eq!(parse_origin("[200:abcd::1]:443").overlay(), Some("YGGDRASIL"));
    assert_eq!(parse_origin("smp6.simplex.im").overlay(), None);
}
