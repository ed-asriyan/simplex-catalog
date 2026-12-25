# SimpleX Unofficial Catalog
The catalog of SimpleX servers, relays and bots at https://simplex-catalog.asriyan.me: anyone adds one, and the catalog keeps checking whether it works.

## Layout
The root holds the project's projections, each a view of the same catalog:

| Directory | Projection |
|---|---|
| `stories/` | how the catalog should behave, as the people who use it see it |
| `design/` | how it is built: its components, what each is responsible for, how they talk |
| `e2e/` | the end-to-end tests: the stories played against the whole running catalog |
| [`src/`](src) | the code: how it works in fact |

## Components and apps
The code is components joined by glue ([`design/README.md`](design/README.md)): each app — a thing deployed on its own — in [`src/apps/`](src/apps), with its composition root and its glue, and each component in [`src/components/`](src/components), its ports in `ports/` and its implementation in `implementation/`; the apps and the ports are the design.

| App | What it is | Made of | Runs on |
|---|---|---|---|
| [`website`](src/apps/website) | the website, in Svelte | `website` | GitHub Pages, deployed on every change to it on `master` |
| [`add-server`](src/apps/add-server), [`add-bot`](src/apps/add-bot), [`add-relay`](src/apps/add-relay) | the edge functions that take what a visitor adds | `submissions` | Supabase, deployed on every change to them on `master` |
| [`database`](src/apps/database) | the database: its migrations and tests are the component, the seed is the app's | `database` | Supabase, deployed on every change to it on `master` |
| [`servers-validator`](src/apps/servers-validator) | checks the SMP and XFTP servers and writes their status | `servers_check`, `simplex`, `geoip`, `info_page` | GitHub Actions, every 12 hours |
| [`relays-validator`](src/apps/relays-validator) | checks the relays, over clearnet, Tor, I2P and Yggdrasil | `relays_check`, `simplex` | GitHub Actions, every 12 hours |
| [`bots-validator`](src/apps/bots-validator) | checks the bots | `bots_check`, `simplex` | GitHub Actions, every 12 hours |

The database and the functions are one Supabase project, the app [`src/apps/database/`](src/apps/database), whose `supabase/config.toml` names the functions' apps too: the Supabase CLI runs from `src/apps/database/`. Each app's README says how to run it locally. The workflows are in [`.github/workflows`](.github/workflows), one set per app, each started by changes to the app or to its components.

## Configuration
The workflows read their settings from the repository's secrets and variables (GitHub: **Settings → Secrets and variables → Actions**, the **Secrets** and **Variables** tabs, **New repository secret** / **New repository variable**). A secret is what must not be seen; a variable, what may: everything the website is built with is in the pages it serves, so it is a variable. The workflows write each app's `.env` from them.

Secrets:

| Name | Used by | Where it comes from |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | the three validators (`SUPABASE_KEY` of their `.env`) | Supabase dashboard, the project → **Project Settings → API Keys** → the secret key (`sb_secret_…`, or the legacy `service_role` one) |
| `SUPABASE_ACCESS_TOKEN` | the deployment of the database and the functions | Supabase dashboard → **Account → Access Tokens** ([supabase.com/dashboard/account/tokens](https://supabase.com/dashboard/account/tokens)) → **Generate new token** |
| `SUPABASE_DB_PASSWORD` | the deployment of the database | the database password set when the project was made; **Project Settings → Database → Reset database password** makes a new one |

Variables:

| Name | Used by | Value |
|---|---|---|
| `SUPABASE_PROJECT_ID` | the deployment of the database and the functions, the website and the validators, which make the project's address `https://<ref>.supabase.co` of it | the project's reference ID: **Project Settings → General**, the `<ref>` of `https://<ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | the website (`VITE_SUPABASE_KEY`) | **Project Settings → API Keys** → the publishable key (`sb_publishable_…`, or the legacy `anon` one) |
| `WEBSITE_URL` | the website (`VITE_URL`) | `https://simplex-catalog.asriyan.me` |
| `SIMPLEX_GROUP_LINK` | the website (`VITE_SIMPLEX_GROUP_LINK`) | the link of the catalog's SimpleX group, which **Join the group chat** opens |
| `SENTRY_DSN` | the website (`VITE_SENTRY_DSN`), optional | Sentry, the project → **Settings → Client Keys (DSN)** |
| `ANALYTICS_MEASUREMENT_ID` | the website (`VITE_ANALYTICS_MEASHUREMENT_ID`), optional | Google Analytics → **Admin → Data streams** → the stream → **Measurement ID** (`G-…`) |
| `VALIDATORS_RETRY_COUNT` | the three validators (`RETRY_COUNT`), optional | how many times a validator asks again after the first try; `3` when it is not set |
