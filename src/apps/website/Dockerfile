# Built from src/, the root of the components and the apps: the website component, its ports and its
# implementation, is outside this app.
FROM node:26 as dev

FROM dev as base

WORKDIR /src

COPY components/website/implementation/.npmrc components/website/implementation/package.json components/website/implementation/package-lock.json components/website/implementation/
COPY apps/website/.npmrc apps/website/package.json apps/website/package-lock.json apps/website/
# Its postinstall installs the component's packages too.
RUN cd apps/website && npm ci

COPY components/website components/website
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
