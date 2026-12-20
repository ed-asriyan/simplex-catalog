//! The country of a host on the clearnet, from a MaxMind GeoIP database (US-B49).

mod lookup;

pub use geoip_ports as ports;

/// The GeoIP database in the file at `path`; an error when it could not be read.
pub fn new(path: &str) -> Result<impl ports::Inbound, String> {
    lookup::GeoIp::open(path)
}
