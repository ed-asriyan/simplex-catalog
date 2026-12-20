# Built from src/, the build context, which holds the ports, the components and the glue the app is made of.
FROM rust:1.100 AS dev

FROM dev AS builder

WORKDIR /src
COPY ports/bots_check ports/bots_check
COPY ports/simplex ports/simplex
COPY components/bots_check components/bots_check
COPY components/simplex components/simplex
COPY glue/bots-validator glue/bots-validator
COPY apps/bots-validator/Cargo.toml apps/bots-validator/Cargo.lock apps/bots-validator/
COPY apps/bots-validator/src apps/bots-validator/src

WORKDIR /src/apps/bots-validator
RUN cargo build --release


FROM debian:stable-slim AS validate

RUN apt-get update \
    && apt-get install -y libssl3 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /src/apps/bots-validator/target/release/validate ./validate

ENV SUPABASE_URL=
ENV SUPABASE_KEY=
ENV SMP_CLIENT_URI=
ENV DRY=
ENV RETRY_COUNT=
ENV TIMEOUT=

CMD ./validate \
    --supabase-url $SUPABASE_URL \
    --supabase-key $SUPABASE_KEY \
    --smp-client-ws-url $SMP_CLIENT_URI \
    --retry-count $RETRY_COUNT \
    --timeout $TIMEOUT \
    $( [ -n "$DRY" ] && echo "--dry" )
