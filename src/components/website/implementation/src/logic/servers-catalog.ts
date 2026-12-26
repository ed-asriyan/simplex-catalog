import type {
    CountryCount, Page, PageOf, Result, Server, ServerCheck, ServersRead, Sort, VisitorGroups,
    ServerLabels as ServerLabelsPort, ServersCatalog as ServersCatalogPort,
    ServerCondition, VisitorCondition } from '../ports';
import { groupsForCatalog } from './filters';
import { LATEST_CHECKED, ONE, only, sortBy } from './reading';

const SORTS = ['host', 'protocol', 'country', 'status', 'uptime7', 'uptime30', 'uptime90', 'last_check', 'created_at'] as const;

/** The servers' table, a server's page and the counts (US-B1…US-B29, US-B40…US-B42, US-B52): the database filters, sorts and pages them. */
export class ServersCatalog implements ServersCatalogPort {
    constructor(
        private readonly servers: ServersRead,
        private readonly labels: ServerLabelsPort,
    ) {}

    list(groups: VisitorGroups, sort: Sort<string>, page: Page): Promise<Result<PageOf<Server>>> {
        const asked = groupsForCatalog<ServerCondition>(groups.map(group => group.map(condition => this.byIds(condition))));
        return this.servers.list(asked, sortBy(SORTS, sort), page);
    }

    server(uuid: string): Promise<Result<Server | null>> {
        return only(this.servers.list([[{ field: 'uuid', asked: 'is', values: [uuid] }]], LATEST_CHECKED, ONE));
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

    /**
     * A condition on the labels as one on the ids of the servers that have them, for the catalog knows no labels
     * (US-B20). Those without a label are too many to name: they are all but those with one.
     */
    private byIds(condition: VisitorCondition): VisitorCondition {
        const { field, asked, values } = condition;
        if (field !== 'label') return condition;
        const labels = this.labels.current();
        const having = new Set(values.flatMap(label => labels[label] ?? []));
        if (!values.includes('none')) return { field: 'uuid', asked, values: [...having] };
        const others = new Set(Object.values(labels).flat().filter(uuid => !having.has(uuid)));
        return { field: 'uuid', asked: asked === 'is' ? 'not' : 'is', values: [...others] };
    }
}
