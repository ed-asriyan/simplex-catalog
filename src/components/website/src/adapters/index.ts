// The website's logic's outbound ports: the component's `Outbound` for the catalog and the functions, and the
// browser and the CDN, which are the website's own.

import type { Outbound } from '../../../../ports/website/ports';
import type { OutboundPorts } from '../ports';
import { BrowserClipboard, BrowserEnvironment, BrowserFiles, LocalVisitorStorage } from './browser';
import { CdnWorldMap } from './world-map';

export function makeOutboundPorts(outbound: Outbound): OutboundPorts {
    return {
        servers: {
            list: (query, page) => outbound.listServers(query, page),
            checks: (serverUuids, page) => outbound.serverChecks(serverUuids, page),
            countWithIdentity: (identity, except) => outbound.countWithIdentity(identity, except),
            countries: page => outbound.countries(page),
        },
        bots: {
            list: (filter, sort, page) => outbound.listBots(filter, sort, page),
            details: botUuid => outbound.botDetails(botUuid),
            checks: (botUuids, page) => outbound.botChecks(botUuids, page),
        },
        relays: {
            list: (filter, sort, page) => outbound.listRelays(filter, sort, page),
            checks: (relayUuids, page) => outbound.relayChecks(relayUuids, page),
        },
        submission: {
            addServer: uri => outbound.addServer(uri),
            addBot: url => outbound.addBot(url),
            addRelay: url => outbound.addRelay(url),
        },
        storage: new LocalVisitorStorage(),
        clipboard: new BrowserClipboard(),
        files: new BrowserFiles(),
        worldMap: new CdnWorldMap(),
        environment: new BrowserEnvironment(),
    };
}
