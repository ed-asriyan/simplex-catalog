# Design
The catalog follows the method's [*Components and glue*](https://github.com/ed-asriyan/aidlc/blob/main/METHOD.md#components-and-glue).

## Overview
```mermaid
flowchart LR
    visitor(visitor)
    maintainer(maintainer)

    subgraph app_website[website]
        website[website]
    end

    subgraph app_servers_validator[servers-validator]
        servers_check[servers_check]
        servers_simplex[simplex]
        geoip[geoip]
        info_page[info_page]
    end

    subgraph app_relays_validator[relays-validator]
        relays_check[relays_check]
        relays_simplex[simplex]
    end

    subgraph app_bots_validator[bots-validator]
        bots_check[bots_check]
        bots_simplex[simplex]
    end

    subgraph app_supabase[supabase]
        submissions[submissions]
        database[database]
    end

    visitor --- website
    maintainer --- database

    website -. "3" .-> submissions
    website -. "9" .-> database

    submissions -. "5" .-> database

    servers_check -- "1" --> servers_simplex
    servers_check -- "1" --> geoip
    servers_check -- "1" --> info_page
    servers_check -. "3" .-> database
    relays_check -- "1" --> relays_simplex
    relays_check -. "3" .-> database
    bots_check -- "5" --> bots_simplex
    bots_check -. "4" .-> database
```

## Components

### website
**Responsible for:** the pages, their routes, the menu and the footer; what the visitor asks a list for, its conditions in groups, its sort and its page, in the page's address and in the older forms of it, and the request that says it to the database; the quick filters of the lists: the two of the website's own for the servers, and those a visitor saves, their order, their names and which of them matches a list; the visitor's labels, which the database does not have: a condition on them is sent as one on the ids of the servers that have them; and bulk mode; taking all it keeps for the visitor to another browser and back, as a file `<host>_<time>.json`; the theme and the columns hidden; the clipboard; telling the visitor what the functions answered; the map of the servers' countries, from the shapes of the world's countries at 1:110m that a CDN serves; Sentry's error reports and the analytics, each when the build gives it its key.

**Not responsible for:** filtering, sorting and paging the servers, the bots and the relays (`database`): it reads the page it shows and no more of a list, and a count beside a list (`14 online · 16 in all`) is the total of a page asked for with the count's conditions; checking anything (the validators); deciding what is a valid address (`submissions`); computing uptime and knowing which bots are approved (`database`).

**Inbound:**
- `mount(target)`

**Outbound:**
- `listServers(groups, sort, page)`, `serverChecks(serverUuids, page)`, `countWithIdentity(identity, except)`, `countries(page)`
- `listBots(groups, text, page)`, `botDetails(uuid)`, `botChecks(botUuids, page)`
- `listRelays(groups, sort, page)`, `relayChecks(relayUuids, page)`
- `addServer(uri)`, `addBot(url)`, `addRelay(url)`: the function's answer, or an error when it could not be reached

**Stateful:** Yes. The browser's `localStorage` of the visitor, as JSON text: the filters a list was last left with under `serversFilter`, `botsFilter` and `relaysFilter`, the filters the visitor saved of each list under `serversSavedFilters`, `botsSavedFilters` and `relaysSavedFilters`, an array, in the visitor's order, of a `name` and its `groups` of conditions; the servers' labels, by server, under `labels_servers_uuid`; the theme chosen under `theme`; and the columns hidden in the servers' and the relays' tables under `serversHiddenColumns` and `relaysHiddenColumns`. Each is read as earlier visits left it; the database keeps nothing of a visitor: the ids of the servers labelled reach it in a request that has a condition on the labels, some 200 of them at most, and are not stored.

An export is a JSON object of what is kept, each as it is under its key:

- `version`: `1`, by which an export is known;
- `filters` and `savedFilters`: by list, `servers`, `bots` and `relays`;
- `labels`: `added` and `ignored`;
- `hiddenColumns`: by table, `servers` and `relays`;
- `theme`: `light` or `dark`; absent when none was chosen.

An import puts what the file holds in place of what is kept, and removes what the file has none of, but for the theme, which stays. A JSON object with no `version` and a list of servers under `added`, `ignored` or both is a file of labels alone, which replaces the labels only. Any other file is no export.

### submissions
**Responsible for:** what a request to a function means: its method (`OPTIONS` answered, anything but `POST` refused), its JSON, whether it holds an address of its kind (a server's with its identity, hosts and port, a bot's, a relay's, short links included), the answer the visitor gets (accepted, or refused with the words the website shows as they are), and storing what it accepts. An address with several hosts is several servers of one identity and one port; a server's default port (5223 for SMP, 443 for XFTP) is no port.

**Not responsible for:** whether an item works (the validators); approving a bot (the maintainer); what the website shows of the answer (`website`).

**Inbound:**
- `addServer(request)`, `addBot(request)`, `addRelay(request)`: a request is its method and its body, as text; an answer is its HTTP status and, but for 204, `{ error }`

**Outbound:**
- `identity(fingerprint)`, `host(host)`: the id of each, found or inserted
- `server(protocol, hostId, identityId, port)`
- `insertBot(address)`: not approved
- `insertRelay(url)`

**Stateful:** No.

### servers_check
**Responsible for:** each server the database lists, once a run, in a random order: testing it, again up to the number of retries while it does not answer; the kind of network its host is on (clearnet, Tor, I2P, Yggdrasil), which gives an overlay host its location (`TOR`, `I2P`, `YGGDRASIL`) and the scheme its info page is asked by (`https` on clearnet, `http` on an overlay); a clearnet host's country; whether its info page, at the server's port, answers; the address a server that answered gives for complaints, none when it is not a SimpleX address; writing the check, and what it found of the server, its profile, in place of the one the server has: the location, the info page and, when it answered, the address for complaints. A server whose location is not found has nothing written.

**Not responsible for:** which servers are listed; uptime; removing a server that stays offline; showing the address (`website`).

**Inbound:**
- `check_servers(retry_count)`: an error when the servers could not be read, or a check or a profile could not be written

**Outbound:**
- `test_server(url)`
- `country(host)`
- `available(url)`
- `read_servers(page)`, `replace_server_profile(server, profile)`, `create_server_check(server_id, availability)`

**Stateful:** No.

### relays_check
**Responsible for:** each relay the database lists, once a run, in a random order: testing it, again up to the number of retries; writing the check, and the name and image it answered with.

**Not responsible for:** which relays are listed; uptime.

**Inbound:**
- `check_relays(retry_count)`

**Outbound:**
- `test_relay(url)`
- `read_relays(page)`, `replace_relay_profile(relay_id, profile)`, `create_relay_check(relay_id, check)`

**Stateful:** No.

### bots_check
**Responsible for:** each approved bot the database lists, once a run, in a random order, and again up to the number of retries while it is not online, as a visitor of its own: reading the bot's profile and welcome message from its address, connecting to it, reading what it writes first within its time, deleting every contact it accepted and telling it so; writing the profile, the first message and the check. The first message is the address's welcome message, whether or not the bot accepts the contact, and, without one, what the bot writes first.

**Not responsible for:** approving a bot; what a bot's commands do.

**Inbound:**
- `check_bots(retry_count)`

**Outbound:**
- `new_visitor()`, `look_up(visitor, address)`, `connect(visitor, link, within)`, `first_message(visitor, contact, within)`, `delete_contact(visitor, contact)`
- `read_bots(page)`, `replace_bot_profile(bot_id, profile)`, `replace_bot_first_message(bot_id, text)`, `create_bot_check(bot_id, check)`

**Stateful:** No.

### simplex
**Responsible for:** the WebSocket API of its app's SimpleX CLI: a server's test (`/_server test`) and, when the server answered, the address for complaints in the information it sent; a relay's test (`/_relay test`) and the profile it answers with; what a visitor of a bot does: a user profile of its own, the plan of a bot's address (its profile, its commands, its welcome message and the link to connect by), connecting, the first message within a time, deleting the contact and telling the bot so.

**Not responsible for:** what a test's answer means for the catalog (the checks), whether the address a server gives for complaints is a SimpleX address; the CLI and the gateway, which are deployed with its app.

**Inbound:**
- `test_server(url)`, `test_relay(url)`
- `new_visitor()`, `look_up(visitor, address)`, `connect(visitor, link, within)`, `first_message(visitor, contact, within)`, `delete_contact(visitor, contact)`

**Outbound:** none.

**Stateful:** Yes. The SimpleX CLI's own database, in its app's container, which lives for one run: the CLI's user profiles, the visitors' among them, their contacts and the connections it has made. A run starts from an empty one.

### geoip
**Responsible for:** resolving a host to its address, and the country a GeoIP database has for it.

**Not responsible for:** hosts on an overlay network (`servers_check`).

**Inbound:**
- `country(host)`

**Outbound:** none.

**Stateful:** No.

### info_page
**Responsible for:** whether a page answers, through the gateway's SOCKS proxy for a host on an overlay network.

**Not responsible for:** which page is asked, or by which scheme (`servers_check`).

**Inbound:**
- `available(url)`

**Outbound:** none.

**Stateful:** No.

### database
**Responsible for:** the schema; the policies and grants on it, which say what each role (`anon`, the public key; `service_role`, the secret key) may read and write; what the website shows of an item, the latest check and the uptime among it, computed from the checks, a row for each item with a column for each field it can be filtered or sorted by; narrowing, sorting and paging those rows, and counting them, by location among others, within the time a statement of `anon` has on as many servers and checks as production holds. Every table has row level security, with a policy for reading and none for anything else, so the public key can change nothing. A check is appended: no role deletes a status, and the history and the uptime are computed from the statuses. A bot that is not approved is in no table and no view `anon` can read.

**Not responsible for:** checking an item (the validators); deciding what is a valid address (`submissions`); approving a bot and removing what has been inactive for 90 days (the maintainer, in the Supabase project); what is shown (`website`).

**Inbound:** PostgREST's API of its tables and views:
- as `anon`: reading the tables and the views the policies let it. The lists are views, which run with the caller's rights, so the policies hold in them, and which PostgREST's own filters narrow, joined by `and` and `or`; an uptime over a period with no check is null in them:
  - `v_server_summaries`: `server_uuid`, `protocol` (`smp`, `xftp`), `host`, `port` (null for the protocol's default), `identity`, `country`, `info_page_available`, `status`, `last_check`, `uptime7`, `uptime30`, `uptime90`, `created_at`, `complaints_address`
  - `v_bot_summaries`: `uuid`, `address`, `name`, `description`, `photo`, `is_online`, `last_check`, `uptime7`, `uptime30`, `uptime90`, `created_at`
  - `v_relays_summaries`: `uuid`, `url`, `name`, `photo`, `is_online`, `last_check`, `uptime7`, `uptime30`, `uptime90`, `created_at`
- as `service_role`: reading and writing the tables

**Outbound:** none.

**Stateful:** Yes. Supabase's Postgres, made by the migrations: a server is a protocol, a host, an identity and a port (`port`, integer, null for the protocol's default), no two the same in all four, null being equal to null, with whether it has an info page (`info_page_available`, boolean, false until a check has found one), the address it gave for complaints when it last answered (`complaints_address`, text, null for none) and its checks, each a status and its time; a host is a name or an address without a port, with its location (`country`, text, null until a check has found it), as the latest check of a server on it found it; a bot has its approval, its profile with its commands, its first message and its checks; a relay has its profile and its checks; an item's latest check and its uptime are not stored, but computed as they are read.
