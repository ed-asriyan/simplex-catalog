# Built from src/, the build context, which holds the components the app is made of: their ports and their
# implementations.
FROM rust:1.100 AS dev

FROM dev AS builder

WORKDIR /src
COPY components/geoip components/geoip
COPY components/info_page components/info_page
COPY components/servers_check components/servers_check
COPY components/simplex components/simplex
COPY apps/servers-validator/Cargo.toml apps/servers-validator/Cargo.lock apps/servers-validator/
COPY apps/servers-validator/src apps/servers-validator/src

WORKDIR /src/apps/servers-validator
RUN cargo build --release


FROM debian:stable-slim AS validate

RUN apt-get update \
    && apt-get install -y libssl3 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ADD https://github.com/P3TERX/GeoLite.mmdb/raw/download/GeoLite2-Country.mmdb ./GeoLite2-Country.mmdb
COPY --from=builder /src/apps/servers-validator/target/release/validate ./validate

ENV SUPABASE_URL=
ENV SUPABASE_KEY=
ENV SMP_CLIENT_URI=
ENV DRY=
ENV RETRY_COUNT=
ENV SOCKS5_PROXY=

CMD ./validate \
    --maxmind-db-path GeoLite2-Country.mmdb \
    --supabase-url $SUPABASE_URL \
    --supabase-key $SUPABASE_KEY \
    --smp-client-ws-url $SMP_CLIENT_URI \
    --retry-count $RETRY_COUNT \
    --socks5-proxy $SOCKS5_PROXY \
    $( [ -n "$DRY" ] && echo "--dry" )
