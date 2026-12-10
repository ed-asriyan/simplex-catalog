# Design

How the catalog is built: its apps, the components they are made of and the glue that joins them, what each component is responsible for, the rules every change keeps, and where code goes. The stories (`stories/README.md`) say what the catalog does; this says what does it. Read it before changing code: its rules hold for every change, inside a stage or not.

## Overview

The catalog is seven apps, each deployed on its own, and the database they meet at.

- **website** is the website, a single-page application published to GitHub Pages. It reads what the catalog knows from the database and asks the functions to add what a visitor submits.
- **add-server**, **add-bot** and **add-relay** are the Supabase project's edge functions. Each takes what a visitor submits and stores it in the database.
- **servers-validator**, **relays-validator** and **bots-validator** are programs run by GitHub Actions every 12 hours. Each takes the list of what it checks from the database, checks every item over the SimpleX network, and writes the result back as a new check.
- **The database** is the Supabase project's Postgres, with PostgREST in front of it: the tables, the views that compute what the website shows, and the rules on who may read and write them. It is not an app of code: it is the outside the apps reach, and its contract is its schema (*The database* below).

```mermaid
flowchart LR
    visitor([visitor]) -->|browser| website
    website -->|reads| database[(database)]
    website -->|one request each| functions["add-server, add-bot, add-relay"]
    functions -->|stores| database
    validators["servers-, relays-, bots-validator<br/>every 12 hours"] -->|reads, writes checks| database
    validators -->|checks servers, relays, bots| network([the SimpleX network])
    maintainer([maintainer]) -->|approves bots| database
```

### Approach: components and glue
The catalog is built as the method's [*Components and glue*](https://github.com/ed-asriyan/aidlc/blob/main/METHOD.md#components-and-glue) says, and its rules hold here as written; this says what they are in the catalog's three languages.

- **A component** is a directory in `src/components/`, with its ports in one file: the interfaces (traits in Rust) `Inbound` and `Outbound`, and the value types they exchange. It shows only its ports and `new`, which makes it from an implementation of its `Outbound` and the settings it is given (an address, a key, a path), and gives its `Inbound`. A component that needs nothing from outside has no `Outbound`.
  - In Rust, a crate: `ports.rs`, and `lib.rs` showing only `pub mod ports` and `pub fn new(…) -> impl Inbound`. Async functions return `impl Future<Output = …>`, and a component takes its `Outbound` as a generic parameter.
  - In TypeScript, for the browser and for Deno alike: `ports.ts`, and `index.ts` exporting only the ports' types and `new…`.
- **The glue** is in each app's `glue/`. It implements a component's `Outbound` with the `Inbound`s of the components that provide it: a method is one call of one provider's function, its arguments and result passed through converters. A converter destructures without a rest pattern (`..` in Rust, `...` in TypeScript) and builds a literal of the other copy, field for field and variant for variant, so a field the copies do not share fails to build. The converters are in `glue/convert/<from>_to_<to>.(rs|ts)`, one module per pair of components and direction.
- **Across the network**, the website reaches the functions by the glue in two halves. In `website`, each of `addServer`, `addBot` and `addRelay` of `website`'s `Outbound` is one `POST` to its function. In each function's app, its handler answers that request by one call of `submissions`' `Inbound`, and puts the answer on the wire as it is, with the same CORS headers on every answer. The request and its answer are the glue's types, in each function's `api.ts`, which the website's half imports; the components share none.
- **An app** is a directory in `src/apps/`: its composition root, which reads its settings, makes one instance of every component it uses and the glue, and starts the app; and its glue. It decides nothing. An app is built and deployed on its own, with its own dependencies and lockfile (`package.json`, or `Cargo.toml` and `Cargo.lock`): two apps may use different versions of the same library, and a component in several apps is built by each with its own.
- **Each component is tested alone**, from its `tests/`, through its `Inbound` with fakes of its `Outbound`. A component that reaches the outside (*Components*, the drivers) and the website are tested by the end-to-end tests instead. The components meet only in the end-to-end tests.

### Rules
These hold for every change.

1. **The apps meet only at the database and the functions.** The website and the validators do not call one another, and the functions are called by the website only: the others read and write the database, which calls none of them.
2. **A visitor reads the database, and writes only by the three functions.** Every table has row level security, with a policy for reading and none for anything else, so the public key can read what the policies let it and change nothing. What writes (`store`, `catalog_db`) does it with the project's secret key.
3. **A check is appended.** Every check adds a status; the history and the uptime are computed from the statuses. No component deletes a status. Removing what has been inactive for 90 days is the maintainer's act in the Supabase project.
4. **What the website shows of an item is derived, not stored.** The latest status and the uptime are computed from the statuses, the uptime in the views; the profile of a bot or a relay is a row of its own, which a check that read one replaces.
5. **The approval of a bot is the database's to enforce, not the website's.** The policies of `bots` and of every table that hangs on a bot, and the bots' view, show nothing of a bot that is not approved, and `catalog_db` reads approved bots only.
6. **What a visitor keeps is the browser's.** The filters last used and the server labels are in the browser's storage; the database knows nothing of a visitor.
7. **What decides is pure; what reaches outside decides nothing.** `servers_check`, `relays_check`, `bots_check`, `submissions` and `website` do no I/O but through their `Outbound` and never read a clock (`website` asks its `Outbound` for `now`); they may log. The drivers (`simplex`, `catalog_db`, `geoip`, `info_page`, `store`, `supabase`, `browser`, `world_map`, `telemetry`) carry and ask, and decide nothing.
8. **A port says in what it gives all that can come of it.** It never throws, rejects or panics: what can fail gives a result that says so (`Result` in TypeScript, `Option` in Rust, `None` when the outside could not be asked), and a driver catches what is thrown behind it. What a port finds is a type of its own (online or offline, accepted or not), never a nested `Option` or a bare `null` that means two things. A port that gives a list is asked for a page of it and gives that page with how many the list holds in all (`Page`, `PageOf`), so no list is cut short where nobody sees it; a caller that needs all of it reads every page.
9. **The SimpleX CLI and the gateway are part of a validator's app.** They are deployed with it and are not components: `simplex` reaches the CLI, and the CLI the SimpleX network; the overlay networks (Tor, I2P, Yggdrasil) are the gateway's.
10. **A migration that changes what a function, the website or a validator uses is part of the same change as their code.**

Each app has an architecture check, which holds the glue and the components it uses to the method's rules and to rule 7, on their sources: no component imports another; a component shows only its ports and `new`; its `tests/` call every function of its `Inbound` (but a driver's and `website`'s); the glue's methods and converters are of the forms above; and a pure component imports no client, uses no `fetch`, `localStorage`, `navigator`, `Deno`, socket, file or clock. Do not loosen a check to make a change pass: a failure means the code is in the wrong place.

## Apps

In each diagram, an arrow is a component's `Outbound` and the provider the glue makes of it, labelled with what it needs (the number of functions).

### website
Components: `website`, `supabase`, `browser`, `world_map`, `telemetry`. Its composition root, `main.ts`, makes them with the settings of the build (Supabase's URL and public key, Sentry's DSN, the analytics' id) and mounts `website` on the page.

```mermaid
flowchart LR
    website -- "the catalog, read (9)" --> supabase
    website -- "the visitor's browser (9)" --> browser
    website -- "the world's countries (1)" --> world_map
    website -- "analytics (1)" --> telemetry
    website -. "addServer, addBot, addRelay: one POST each" .-> functions["add-server, add-bot, add-relay"]
```

Its glue, `glue/website.ts`: `website`'s `Outbound`, from `supabase` (`listServers`, `serverChecks`, `countWithIdentity`, `countries`, `listBots`, `botDetails`, `botChecks`, `listRelays`, `relayChecks`), `browser` (`loadFilters`, `saveFilters`, `loadLabels`, `saveLabels`, `copy`, `saveFile`, `openFile`, `host`, `now`), `world_map` (`countries`), `telemetry` (`track`), and the website's half of the functions' glue (`addServer`, `addBot`, `addRelay`).

### add-server, add-bot, add-relay
Components: `submissions`, `store`. Each app's `index.ts` makes them with Supabase's URL and secret key, and serves its function: each request is one call of `submissions`' `addServer`, `addBot` or `addRelay`.

```mermaid
flowchart LR
    request([request]) -. "one call" .-> submissions
    submissions -- "where the servers, bots and relays are kept (5)" --> store
```

Its glue, `glue/submissions.ts`: `submissions`' `Outbound`, from `store`'s `identity`, `host`, `server`, `insertBot`, `insertRelay`; and `api.ts`, the request (`{ uri }` or `{ url }`) and the answer (no body, or `{ error }`), which the website's half imports.

### servers-validator
Components: `servers_check`, `simplex`, `geoip`, `info_page`, `catalog_db`. Its composition root, `main.rs`, reads its arguments (the CLI's address, the GeoIP database, the gateway's SOCKS proxy, Supabase's URL and secret key, the number of retries, a dry run), makes them, and makes one call, `servers_check`'s `check_servers`; it ends with an error when that gives one. The schedule is GitHub Actions'.

```mermaid
flowchart LR
    servers_check -- "testing a server (1)" --> simplex
    servers_check -- "a clearnet host's country (1)" --> geoip
    servers_check -- "whether an info page answers (1)" --> info_page
    servers_check -- "the servers and their checks (2)" --> catalog_db
```

Its glue, `glue/servers_check.rs`: `servers_check`'s `Outbound`, from `simplex`'s `test_server`, `geoip`'s `country`, `info_page`'s `available`, and `catalog_db`'s `read_servers` and `create_server_check`.

### relays-validator
Components: `relays_check`, `simplex`, `catalog_db`. `main.rs` as the servers validator's, without the GeoIP database and the proxy; its one call is `check_relays`.

```mermaid
flowchart LR
    relays_check -- "testing a relay (1)" --> simplex
    relays_check -- "the relays, their profiles and checks (3)" --> catalog_db
```

Its glue, `glue/relays_check.rs`: `relays_check`'s `Outbound`, from `simplex`'s `test_relay`, and `catalog_db`'s `read_relays`, `replace_relay_profile` and `create_relay_check`.

### bots-validator
Components: `bots_check`, `simplex`, `catalog_db`. `main.rs` as the relays validator's; its one call is `check_bots`.

```mermaid
flowchart LR
    bots_check -- "a visitor of the bots, their addresses and contacts (5)" --> simplex
    bots_check -- "the bots, their profiles, first messages and checks (4)" --> catalog_db
```

Its glue, `glue/bots_check.rs`: `bots_check`'s `Outbound`, from `simplex`'s `new_visitor`, `look_up`, `connect`, `first_message` and `delete_contact`, and `catalog_db`'s `read_bots`, `replace_bot_profile`, `replace_bot_first_message` and `create_bot_check`.

## Components

### `website` — the website
A Svelte application.

**Responsible for:** the pages, their routes, the menu and the footer; what a list does with what it read (the servers' filtering by status, type, location, info page and the visitor's labels, their sorting and paging are the website's, because a server's status, country and info page come from its latest check and the labels are the visitor's; the bots' and relays' are asked of the database with the query); the visitor's filters and labels, their import and export as `<host>_labels_<time>.json`, and bulk mode; telling the visitor what the functions answered; the map of the servers' countries.

**Not responsible for:** checking anything, deciding what is a valid address (`submissions` does), computing uptime (the views do), or knowing which bots are approved (the policies do).

**Inbound:** `mount(target)`.

**Outbound:**
- the catalog, read: `listServers(query, page)`, `serverChecks(serverUuids, page)`, `countWithIdentity(identity, except)`, `countries(page)`, `listBots(filter, sort, page)`, `botDetails(uuid)`, `botChecks(botUuids, page)`, `listRelays(filter, sort, page)`, `relayChecks(relayUuids, page)`;
- what a visitor adds: `addServer(uri)`, `addBot(url)`, `addRelay(url)`, each the function's answer, or an error when it could not be reached;
- the visitor's browser: `loadFilters(list)`, `saveFilters(list, filters)`, `loadLabels()`, `saveLabels(labels)`, `copy(text)`, `saveFile(name, contents, type)`, `openFile(type)`, `host()`, `now()`;
- `worldCountries()`, the shapes of the world's countries;
- `track(event)`, what a visitor did, for analytics.

It is tested by the end-to-end tests, with its screenshots.

### `supabase` — the catalog, read
A driver, with Supabase's public key.

**Responsible for:** reading the tables and the views through PostgREST as `anon`: a page of the servers a query lets through, in an order that stays the same from page to page; the checks of the servers, bots and relays given, oldest first; how many servers have an identity; the servers online and offline per location; a page of the bots or the relays a filter lets through, sorted, bots equal in the sort field by their names; a bot's commands and first message.

**Inbound:** `listServers`, `serverChecks`, `countWithIdentity`, `countries`, `listBots`, `botDetails`, `botChecks`, `listRelays`, `relayChecks`.

### `browser` — the visitor's browser
A driver.

**Responsible for:** the browser's storage of the filters and the labels, read as earlier visits left them; the clipboard; saving a file and letting the visitor open one; the host the website is served from, and the time.

**Inbound:** `loadFilters`, `saveFilters`, `loadLabels`, `saveLabels`, `copy`, `saveFile`, `openFile`, `host`, `now`.

### `world_map` — the world's countries
A driver.

**Responsible for:** the shapes of the world's countries at 1:110m, as TopoJSON, from a CDN: the website has no copy of its own.

**Inbound:** `countries()`.

### `telemetry` — error reports and analytics
A driver, made with Sentry's DSN and the analytics' id, either of which may be missing.

**Responsible for:** starting Sentry's error reports and the analytics' script when it is made, and sending what a visitor did.

**Inbound:** `track(event)`.

### `submissions` — what a visitor adds
Pure, in Deno.

**Responsible for:** what a request to a function means: its method (`OPTIONS` answered, anything but `POST` refused), its JSON, whether it holds an address of its kind (a server's with its identity and hosts, a bot's, a relay's, short links included), which answer the visitor gets (accepted, or refused with the words the website shows as they are), and storing what it accepts. An address with several hosts is several servers of one identity.

**Not responsible for:** whether an item works (the validators check it), approving a bot, or what the website shows of the answer.

**Inbound:** `addServer(request)`, `addBot(request)`, `addRelay(request)`: a request is its method and its body, as text; an answer is its HTTP status and, but for 204, `{ error }`.

**Outbound:** `identity(fingerprint)` and `host(host)`, the id of each, found or inserted; `server(protocol, hostId, identityId)`; `insertBot(address)`; `insertRelay(url)`. Each stores what is already there without changing anything, and gives an error with the database's words when it could not.

### `store` — where submissions are kept
A driver, in Deno, with Supabase's secret key.

**Inbound:** `identity`, `host`, `server`, `insertBot`, `insertRelay`, as `submissions`' `Outbound` needs them; a bot is inserted not approved.

### `servers_check` — checking the servers
Pure, in Rust.

**Responsible for:** for each server the database lists, once a run, in a random order: testing it, again up to the number of retries while it does not answer; the kind of network its host is on (clearnet, Tor, I2P, Yggdrasil), which gives its location for an overlay host (`TOR`, `I2P`, `YGGDRASIL`) and the scheme its info page is asked by (`https` on clearnet, `http` on an overlay); a clearnet host's country; whether its info page answers; and writing the check. A server whose location is not found has no check written.

**Not responsible for:** which servers are listed, uptime, or removing a server that stays offline.

**Inbound:** `check_servers(retry_count)`: an error when the servers could not be read or a check could not be written.

**Outbound:** `test_server(url)`; `country(host)`; `available(url)`; `read_servers(page)`; `create_server_check(server_id, check)`.

### `relays_check` — checking the relays
Pure, in Rust.

**Responsible for:** for each relay the database lists, once a run, in a random order: testing it, again up to the number of retries, and writing the check and the name and image it answered with.

**Not responsible for:** which relays are listed, or uptime.

**Inbound:** `check_relays(retry_count)`.

**Outbound:** `test_relay(url)`; `read_relays(page)`; `replace_relay_profile(relay_id, profile)`; `create_relay_check(relay_id, check)`.

### `bots_check` — checking the bots
Pure, in Rust.

**Responsible for:** for each bot the database lists, once a run, in a random order, and again up to the number of retries while it is not online, as a visitor of its own: reading the bot's profile from its address, connecting to it, reading what it writes first within its time, deleting the contact, and writing the profile, the first message and the check.

**Not responsible for:** approving a bot, or what a bot's commands do.

**Inbound:** `check_bots(retry_count)`.

**Outbound:** `new_visitor()`; `look_up(visitor, address)`; `connect(visitor, link, within)`; `first_message(visitor, contact, within)`; `delete_contact(visitor, contact)`; `read_bots(page)`; `replace_bot_profile(bot_id, profile)`; `replace_bot_first_message(bot_id, text)`; `create_bot_check(bot_id, check)`.

### `simplex` — the SimpleX CLI
A driver, in Rust, made with the address of its app's CLI.

**Responsible for:** the CLI's WebSocket API: a server's test (`/_server test`), a relay's test (`/_relay test`) with the profile it answers with, and what a visitor of a bot does: a user profile of its own, the plan of a bot's address (its profile, its commands and the link to connect by), connecting, the first message within a time, and deleting the contact.

**Inbound:** `test_server`, `test_relay`, `new_visitor`, `look_up`, `connect`, `first_message`, `delete_contact`.

### `catalog_db` — the catalog, written
A driver, in Rust, with Supabase's secret key; in a dry run it reads and writes nothing.

**Responsible for:** reading the servers, the relays and the approved bots, a page at a time, and writing a server's check, a relay's profile and check, a bot's profile, first message and check.

**Inbound:** `read_servers`, `create_server_check`, `read_relays`, `replace_relay_profile`, `create_relay_check`, `read_bots`, `replace_bot_profile`, `replace_bot_first_message`, `create_bot_check`.

### `geoip` — a host's country
A driver, in Rust, made with the path of a GeoIP database.

**Responsible for:** resolving a host to its address and giving the country the database has for it.

**Inbound:** `country(host)`.

### `info_page` — whether an info page answers
A driver, in Rust, made with the gateway's SOCKS proxy.

**Inbound:** `available(url)`: whether the page answers, through the proxy for an overlay host.

### The database
The Supabase project's Postgres, with PostgREST in front of it, made by the migrations.

It is responsible for the schema; the policies and grants on it, which say what each role (`anon`, the public key; `service_role`, the secret key) may read and write; and the views that compute what the website shows, the latest check and the uptime among them. It is not responsible for checking an item, deciding what is a valid address, approving a bot (the maintainer does, in the project), or what is shown.

Servers, relays and bots each have their own tables: a server is a host with an identity, with the checks of it; a relay has its profile and its checks; a bot has its approval, its profile with its commands, its first message and its checks. The views summarise them.

Its contract is its schema, the tables, the views and the policies and grants on them as the migrations leave them: what `supabase`, `store` and `catalog_db` read and write. Its tests are pgTAP tests run against it as each role: what each can read and write, that a bot not approved is in no table and no view `anon` can read (a view runs as its owner and passes by the policies unless it is made to run as the caller), that a status is never deleted, and what the views compute.

### The maintainer
Not a component: a person with the Supabase project. They approve a bot and remove what has been inactive for 90 days, there and not on the website.

## Source layout

```text
src/
  components/
    <component>/tests/        the component tested from outside, through new and its ports, with fakes of its Outbound
    website/                  ports.ts, index.ts; the pages and their parts, the stores of what they show, in Svelte
    supabase/ browser/ world_map/ telemetry/
                              ports.ts, index.ts, and what reaches the outside
    submissions/              ports.ts, index.ts; the meaning of a request and of an address (Deno)
    store/                    ports.ts, index.ts (Deno)
    servers_check/ relays_check/ bots_check/
                              Cargo.toml, Cargo.lock, src/lib.rs, src/ports.rs, and the check
    simplex/ catalog_db/ geoip/ info_page/
                              Cargo.toml, Cargo.lock, src/lib.rs, src/ports.rs, and what reaches the outside
  apps/
    website/                  package.json, index.html, vite.config.ts, src/main.ts (the composition root), src/glue/,
                              eslint.config.js (its architecture check); built and published to GitHub Pages
    add-server/ add-bot/ add-relay/
                              index.ts (the composition root and the handler), api.ts (the request and the answer),
                              glue/, architecture.test.ts
    servers-validator/ relays-validator/ bots-validator/
                              Cargo.toml, Cargo.lock, src/main.rs (the composition root), src/glue/,
                              tests/architecture.rs; Dockerfile, docker-compose.yml, and the CLI's image and the
                              gateway it is deployed with
    database/supabase/        the Supabase project: config.toml (which points each function at its app), seed.sql,
                              migrations/ (<UTC timestamp>_<description>.sql, applied in that order),
                              tests/ (pgTAP, <name>.test.sql, run by `supabase test db`)
.github/workflows/            a CI and a build or deploy per app; a validate per validator, every 12 hours
e2e/                          the end-to-end tests and their harness
```

Where a change goes:
- What a visitor reads or does on a page: `website`; what it needs from outside, a function of its `Outbound`, the driver's function that provides it, and the glue method between them.
- A new thing a visitor can add: a function of `submissions`' `Inbound` and of `store`'s, an app for its function with its `api.ts`, its tables and policies in a migration and their pgTAP tests, a validator for it, and its pages, in one change.
- A new check of a server, a relay or a bot: a function of the check's `Outbound`, the driver's function that provides it, the glue method, and the step in the check; a new column the website shows is a migration.
- What the website shows, computed from checks: the views, in a new migration, and their pgTAP tests.
