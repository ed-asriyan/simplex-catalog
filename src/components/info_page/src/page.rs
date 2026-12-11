use std::time::Duration;

use crate::ports::Inbound;

pub(crate) struct InfoPage {
    client: reqwest::Client,
}

impl InfoPage {
    pub(crate) fn through(socks5_proxy: &str) -> Result<Self, String> {
        let proxy = reqwest::Proxy::all(socks5_proxy).map_err(|e| e.to_string())?;
        let client = reqwest::Client::builder()
            .proxy(proxy)
            .build()
            .map_err(|e| e.to_string())?;
        Ok(Self { client })
    }
}

impl Inbound for InfoPage {
    async fn available(&self, url: &str) -> bool {
        let Ok(response) = self
            .client
            .get(url)
            .timeout(Duration::from_secs(5))
            .send()
            .await
        else {
            return false;
        };
        response
            .text()
            .await
            .is_ok_and(|text| text.to_lowercase().contains("simplex"))
    }
}
