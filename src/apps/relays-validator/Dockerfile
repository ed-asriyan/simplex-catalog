# Built from src/, the build context, which holds the ports, the components and the glue the app is made of.
FROM rust:1.100 AS dev

FROM dev AS builder

WORKDIR /src
COPY ports/relays_check ports/relays_check
COPY ports/simplex ports/simplex
COPY components/relays_check components/relays_check
COPY components/simplex components/simplex
COPY glue/relays-validator glue/relays-validator
COPY apps/relays-validator/Cargo.toml apps/relays-validator/Cargo.lock apps/relays-validator/
COPY apps/relays-validator/src apps/relays-validator/src

WORKDIR /src/apps/relays-validator
RUN cargo build --release


FROM debian:stable-slim AS validate

RUN apt-get update \
    && apt-get install -y libssl3 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /src/apps/relays-validator/target/release/validate ./validate

ENV SUPABASE_URL=
ENV SUPABASE_KEY=
ENV SMP_CLIENT_URI=
ENV DRY=
ENV RETRY_COUNT=

CMD ./validate \
    --supabase-url $SUPABASE_URL \
    --supabase-key $SUPABASE_KEY \
    --smp-client-ws-url $SMP_CLIENT_URI \
    --retry-count $RETRY_COUNT \
    $( [ -n "$DRY" ] && echo "--dry" )
