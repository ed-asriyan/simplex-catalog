# Design
The catalog follows the method's [*Components and glue*](https://github.com/ed-asriyan/aidlc/blob/main/METHOD.md#components-and-glue).

## Overview
```mermaid
flowchart LR
    visitor(visitor)
    maintainer(maintainer)

    subgraph app_website[website]
        website[website]
        supabase[supabase]
        browser[browser]
        world_map[world_map]
        telemetry[telemetry]
    end

    subgraph app_add_server[add-server]
        add_server_submissions[submissions]
        add_server_store[store]
    end

    subgraph app_add_bot[add-bot]
        add_bot_submissions[submissions]
        add_bot_store[store]
    end

    subgraph app_add_relay[add-relay]
        add_relay_submissions[submissions]
        add_relay_store[store]
    end

    subgraph app_servers_validator[servers-validator]
        servers_check[servers_check]
        servers_simplex[simplex]
        geoip[geoip]
        info_page[info_page]
        servers_catalog_db[catalog_db]
    end

    subgraph app_relays_validator[relays-validator]
        relays_check[relays_check]
        relays_simplex[simplex]
        relays_catalog_db[catalog_db]
    end

    subgraph app_bots_validator[bots-validator]
        bots_check[bots_check]
        bots_simplex[simplex]
        bots_catalog_db[catalog_db]
    end

    subgraph app_database[database]
        database[database]
    end

    visitor --- website
    maintainer --- database

    website -- "9" --> supabase
    website -- "9" --> browser
    website -- "1" --> world_map
    website -- "1" --> telemetry
    website -. "addServer" .-> add_server_submissions
    website -. "addBot" .-> add_bot_submissions
    website -. "addRelay" .-> add_relay_submissions

    add_server_submissions -- "5" --> add_server_store
    add_bot_submissions -- "5" --> add_bot_store
    add_relay_submissions -- "5" --> add_relay_store

    servers_check -- "1" --> servers_simplex
    servers_check -- "1" --> geoip
    servers_check -- "1" --> info_page
    servers_check -- "2" --> servers_catalog_db
    relays_check -- "1" --> relays_simplex
    relays_check -- "3" --> relays_catalog_db
    bots_check -- "5" --> bots_simplex
    bots_check -- "4" --> bots_catalog_db

    supabase --> database
    add_server_store --> database
    add_bot_store --> database
    add_relay_store --> database
    servers_catalog_db --> database
    relays_catalog_db --> database
    bots_catalog_db --> database
```

## Components

### website
**Responsible for:** the pages, their routes, the menu and the footer; what a list does with what it read (the servers' filtering by status, type, location, info page and the visitor's labels, their sorting and paging, because a server's status, country and info page come from its latest check and the labels are the visitor's; the bots' and relays' are asked of the database with the query); the visitor's filters and labels, their import and export as `<host>_labels_<time>.json`, and bulk mode; telling the visitor what the functions answered; the map of the servers' countries.

**Not responsible for:** checking anything; deciding what is a valid address (`submissions`); computing uptime (`database`); knowing which bots are approved (`database`).

**Inbound:**
- `mount(target)`

**Outbound:**
- `listServers(query, page)`, `serverChecks(serverUuids, page)`, `countWithIdentity(identity, except)`, `countries(page)`
- `listBots(filter, sort, page)`, `botDetails(uuid)`, `botChecks(botUuids, page)`
- `listRelays(filter, sort, page)`, `relayChecks(relayUuids, page)`
- `addServer(uri)`, `addBot(url)`, `addRelay(url)`: the function's answer, or an error when it could not be reached
- `loadFilters(list)`, `saveFilters(list, filters)`, `loadLabels()`, `saveLabels(labels)`
- `copy(text)`, `saveFile(name, contents, type)`, `openFile(type)`, `host()`, `now()`
- `worldCountries()`
- `track(event)`

**Stateful:** No.

### supabase
**Responsible for:** reading the database through PostgREST with the public key: a page of the servers a query lets through, in an order that stays the same from page to page; the checks of the servers, bots and relays given, oldest first; how many servers have an identity; the servers online and offline per location; a page of the bots or the relays a filter lets through, sorted, bots equal in the sort field by their names; a bot's commands and first message.

**Not responsible for:** what the website does with what it read; writing anything.

**Inbound:**
- `listServers(query, page)`, `serverChecks(serverUuids, page)`, `countWithIdentity(identity, except)`, `countries(page)`
- `listBots(filter, sort, page)`, `botDetails(uuid)`, `botChecks(botUuids, page)`
- `listRelays(filter, sort, page)`, `relayChecks(relayUuids, page)`

**Outbound:** none.

**Stateful:** No.

### browser
**Responsible for:** the browser's storage of the visitor's filters and labels; the clipboard; saving a file and letting the visitor open one; the host the website is served from, and the time.

**Not responsible for:** what the filters and the labels mean, or the name of a file.

**Inbound:**
- `loadFilters(list)`, `saveFilters(list, filters)`, `loadLabels()`, `saveLabels(labels)`
- `copy(text)`, `saveFile(name, contents, type)`, `openFile(type)`
- `host()`, `now()`

**Outbound:** none.

**Stateful:** Yes. The browser's `localStorage` of the visitor, as JSON text: the filters a list was last left with under `serversFilter`, `botsFilter` and `relaysFilter`, and the servers' labels, by server, under `labels_servers_uuid`. Each is read as earlier visits left it; the database knows nothing of a visitor.

### world_map
**Responsible for:** the shapes of the world's countries at 1:110m, as TopoJSON, from a CDN: the website has no copy of its own.

**Not responsible for:** where the servers are, or how the map is drawn.

**Inbound:**
- `countries()`

**Outbound:** none.

**Stateful:** No.

### telemetry
**Responsible for:** starting Sentry's error reports and the analytics' script, each when it is given its key; sending what a visitor did.

**Not responsible for:** which events there are, or when they happen.

**Inbound:**
- `track(event)`

**Outbound:** none.

**Stateful:** No.

### submissions
**Responsible for:** what a request to a function means: its method (`OPTIONS` answered, anything but `POST` refused), its JSON, whether it holds an address of its kind (a server's with its identity and hosts, a bot's, a relay's, short links included), the answer the visitor gets (accepted, or refused with the words the website shows as they are), and storing what it accepts. An address with several hosts is several servers of one identity.

**Not responsible for:** whether an item works (the validators); approving a bot (the maintainer); what the website shows of the answer (`website`).

**Inbound:**
- `addServer(request)`, `addBot(request)`, `addRelay(request)`: a request is its method and its body, as text; an answer is its HTTP status and, but for 204, `{ error }`

**Outbound:**
- `identity(fingerprint)`, `host(host)`: the id of each, found or inserted
- `server(protocol, hostId, identityId)`
- `insertBot(address)`, `insertRelay(url)`

**Stateful:** No.

### store
**Responsible for:** writing what a visitor submitted with the secret key: an identity, a host and a server, each found or inserted; a bot, not approved; a relay. Storing what is already there changes nothing; what could not be stored is an error with the database's words.

**Not responsible for:** whether what it stores is an address.

**Inbound:**
- `identity(fingerprint)`, `host(host)`, `server(protocol, hostId, identityId)`
- `insertBot(address)`, `insertRelay(url)`

**Outbound:** none.

**Stateful:** No.

### servers_check
**Responsible for:** each server the database lists, once a run, in a random order: testing it, again up to the number of retries while it does not answer; the kind of network its host is on (clearnet, Tor, I2P, Yggdrasil), which gives an overlay host its location (`TOR`, `I2P`, `YGGDRASIL`) and the scheme its info page is asked by (`https` on clearnet, `http` on an overlay); a clearnet host's country; whether its info page answers; writing the check. A server whose location is not found has no check written.

**Not responsible for:** which servers are listed; uptime; removing a server that stays offline.

**Inbound:**
- `check_servers(retry_count)`: an error when the servers could not be read or a check could not be written

**Outbound:**
- `test_server(url)`
- `country(host)`
- `available(url)`
- `read_servers(page)`, `create_server_check(server_id, check)`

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
**Responsible for:** each bot the database lists, once a run, in a random order, and again up to the number of retries while it is not online, as a visitor of its own: reading the bot's profile from its address, connecting to it, reading what it writes first within its time, deleting the contact; writing the profile, the first message and the check.

**Not responsible for:** approving a bot; what a bot's commands do.

**Inbound:**
- `check_bots(retry_count)`

**Outbound:**
- `new_visitor()`, `look_up(visitor, address)`, `connect(visitor, link, within)`, `first_message(visitor, contact, within)`, `delete_contact(visitor, contact)`
- `read_bots(page)`, `replace_bot_profile(bot_id, profile)`, `replace_bot_first_message(bot_id, text)`, `create_bot_check(bot_id, check)`

**Stateful:** No.

### simplex
**Responsible for:** the WebSocket API of its app's SimpleX CLI: a server's test (`/_server test`); a relay's test (`/_relay test`) and the profile it answers with; what a visitor of a bot does: a user profile of its own, the plan of a bot's address (its profile, its commands and the link to connect by), connecting, the first message within a time, deleting the contact.

**Not responsible for:** what a test's answer means for the catalog; the CLI itself and the gateway, which are deployed with the app.

**Inbound:**
- `test_server(url)`, `test_relay(url)`
- `new_visitor()`, `look_up(visitor, address)`, `connect(visitor, link, within)`, `first_message(visitor, contact, within)`, `delete_contact(visitor, contact)`

**Outbound:** none.

**Stateful:** No.

### catalog_db
**Responsible for:** reading and writing the database through PostgREST with the secret key: the servers, the relays and the approved bots, a page at a time; a server's check; a relay's profile and check; a bot's profile, first message and check. In a dry run it reads and writes nothing.

**Not responsible for:** what a check finds.

**Inbound:**
- `read_servers(page)`, `create_server_check(server_id, check)`
- `read_relays(page)`, `replace_relay_profile(relay_id, profile)`, `create_relay_check(relay_id, check)`
- `read_bots(page)`, `replace_bot_profile(bot_id, profile)`, `replace_bot_first_message(bot_id, text)`, `create_bot_check(bot_id, check)`

**Outbound:** none.

**Stateful:** No.

### geoip
**Responsible for:** resolving a host to its address, and the country a GeoIP database has for it.

**Not responsible for:** hosts on an overlay network.

**Inbound:**
- `country(host)`

**Outbound:** none.

**Stateful:** No.

### info_page
**Responsible for:** whether a page answers, through the gateway's SOCKS proxy for a host on an overlay network.

**Not responsible for:** which page is asked, or by which scheme.

**Inbound:**
- `available(url)`

**Outbound:** none.

**Stateful:** No.

### database
**Responsible for:** the schema; the policies and grants on it, which say what each role (`anon`, the public key; `service_role`, the secret key) may read and write; the views that compute what the website shows, the latest check and the uptime among them. Every table has row level security, with a policy for reading and none for anything else, so the public key can change nothing. A check is appended: no role deletes a status, and the history and the uptime are computed from the statuses. A bot that is not approved is in no table and no view `anon` can read.

**Not responsible for:** checking an item (the validators); deciding what is a valid address (`submissions`); approving a bot and removing what has been inactive for 90 days (the maintainer, in the Supabase project); what is shown (`website`).

**Inbound:**
- as `anon`: reading the tables and the views the policies let it
- as `service_role`: reading and writing the tables

**Outbound:** none.

**Stateful:** Yes. Postgres, with PostgREST in front of it, made by the migrations in `src/backend/supabase/migrations/`:
- a server is a host with an identity, an address with several hosts being several servers of one identity: `server_identities`, `server_hosts`, `servers`, and its checks, `server_statuses`;
- a bot: `bots`, with its approval; its profile, `bot_profiles`, with its commands, `bot_commands`, and a command's reply, `bot_command_reply_messages`; its first message, `bot_greeting_messages`; its checks, `bot_statuses`;
- a relay: `relays`; its profile, `relay_profiles`; its checks, `relay_statuses`;
- the views: `v_server_summaries`, `v_bot_summaries` and `v_relays_summaries`, each item with its latest check and its uptime; `v_orphaned_server_hosts` and `v_orphaned_server_identities`, what no server names.
