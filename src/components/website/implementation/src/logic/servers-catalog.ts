import type {
    CountryCount, Page, PageOf, Result, Server, ServerCheck, ServersRead, Sort, VisitorGroups,
    ServerLabels as ServerLabelsPort, ServersCatalog as ServersCatalogPort } from '../ports';

/** The servers' table, a server's page and the counts (US-B1…US-B29, US-B40…US-B42, US-B52): the database filters, sorts and pages them. */
export class ServersCatalog implements ServersCatalogPort {
    constructor(
        private readonly servers: ServersRead,
        private readonly labels: ServerLabelsPort,
    ) {}

    list(_groups: VisitorGroups, _sort: Sort<string>, _page: Page): Promise<Result<PageOf<Server>>> {
        void this.labels;
        throw new Error('todo');
    }

    server(_uuid: string): Promise<Result<Server | null>> {
        throw new Error('todo');
    }

    checks(serverUuids: string[], page: Page): Promise<Result<PageOf<ServerCheck>>> {
        return this.servers.checks(serverUuids, page);
    }

    othersWithIdentity(server: Server): Promise<Result<number>> {
        return this.servers.countWithIdentity(server.identity, server.uuid);
    }

    countries(page: Page): Promise<Result<PageOf<CountryCount>>> {
        return this.servers.countries(page);
    }
}
