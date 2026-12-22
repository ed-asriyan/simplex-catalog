use std::net::{IpAddr, ToSocketAddrs};

use crate::ports::Inbound;

pub(crate) struct GeoIp {
    reader: maxminddb::Reader<Vec<u8>>,
}

impl GeoIp {
    pub(crate) fn open(path: &str) -> Result<Self, String> {
        maxminddb::Reader::open_readfile(path)
            .map(|reader| Self { reader })
            .map_err(|e| format!("Cannot read the GeoIP database {path}: {e}"))
    }

    fn lookup(&self, host: &str) -> Option<String> {
        let ip: IpAddr = match host.parse() {
            Ok(ip) => ip,
            Err(_) => (host, 0).to_socket_addrs().ok()?.next()?.ip(),
        };
        let country: maxminddb::geoip2::Country = self.reader.lookup(ip).ok()?.decode().ok()??;
        country.country.iso_code.map(str::to_string)
    }
}

impl Inbound for GeoIp {
    async fn country(&self, host: &str) -> Option<String> {
        self.lookup(host)
    }
}
