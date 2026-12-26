// The website's `Outbound`: each function one call of the database's or the functions' network half.

import type {
    Bot, BotCheck, BotCondition, BotDetails, CountryCount, Groups, Outbound, Page, PageOf, Relay, RelayCheck,
    RelayCondition, RelaysSortField, Result, Server, ServerCheck, ServerCondition, ServersSortField, Sort,
} from '../../../components/website/ports/ports';
import type { Bots, Relays, Servers } from './database';
import type { Functions } from './functions';

export class Website implements Outbound {
    constructor(
        private readonly servers: Servers,
        private readonly bots: Bots,
        private readonly relays: Relays,
        private readonly functions: Functions,
    ) {}

    listServers(groups: Groups<ServerCondition>, sort: Sort<ServersSortField>, page: Page): Promise<Result<PageOf<Server>>> {
        return this.servers.list(groups, sort, page);
    }

    serverChecks(serverUuids: string[], page: Page): Promise<Result<PageOf<ServerCheck>>> {
        return this.servers.checks(serverUuids, page);
    }

    countWithIdentity(identity: string, except: string): Promise<Result<number>> {
        return this.servers.countWithIdentity(identity, except);
    }

    countries(page: Page): Promise<Result<PageOf<CountryCount>>> {
        return this.servers.countries(page);
    }

    listBots(groups: Groups<BotCondition>, text: string, page: Page): Promise<Result<PageOf<Bot>>> {
        return this.bots.list(groups, text, page);
    }

    botDetails(botUuid: string): Promise<Result<BotDetails | null>> {
        return this.bots.details(botUuid);
    }

    botChecks(botUuids: string[], page: Page): Promise<Result<PageOf<BotCheck>>> {
        return this.bots.checks(botUuids, page);
    }

    listRelays(groups: Groups<RelayCondition>, sort: Sort<RelaysSortField>, page: Page): Promise<Result<PageOf<Relay>>> {
        return this.relays.list(groups, sort, page);
    }

    relayChecks(relayUuids: string[], page: Page): Promise<Result<PageOf<RelayCheck>>> {
        return this.relays.checks(relayUuids, page);
    }

    addServer(uri: string): Promise<Result<void>> {
        return this.functions.addServer(uri);
    }

    addBot(url: string): Promise<Result<void>> {
        return this.functions.addBot(url);
    }

    addRelay(url: string): Promise<Result<void>> {
        return this.functions.addRelay(url);
    }
}
