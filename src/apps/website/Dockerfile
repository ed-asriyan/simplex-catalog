# Built from src/, the root of the ports, the components, the glue and the apps: the website component, its ports
# and the app's glue are outside this app.
FROM node:26 as dev

FROM dev as base

WORKDIR /src

COPY components/website/.npmrc components/website/package.json components/website/package-lock.json components/website/
RUN cd components/website && npm ci

COPY apps/website/.npmrc apps/website/package.json apps/website/package-lock.json apps/website/
RUN cd apps/website && npm ci

COPY ports/website ports/website
COPY components/website components/website
COPY glue/website glue/website
COPY apps/website apps/website

WORKDIR /src/apps/website

FROM base as builder
ARG VITE_URL
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_KEY
ARG VITE_SIMPLEX_GROUP_LINK
ARG VITE_SENTRY_DSN
ARG VITE_ANALYTICS_MEASHUREMENT_ID
ARG NODE_ENV

RUN npm run build -- --mode $NODE_ENV

FROM scratch as bundle
COPY --from=builder /src/apps/website/dist /dist
ENTRYPOINT sh

FROM nginx as app
COPY --from=bundle /dist /var/www/html/
COPY apps/website/nginx.conf /etc/nginx/nginx.conf
