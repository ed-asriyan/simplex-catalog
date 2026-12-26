import type {
    ListCounts, Page, PageOf, Relay, RelayCheck, RelaysRead, Result, Sort, VisitorGroups,
    RelaysCatalog as RelaysCatalogPort, RelayCondition } from '../ports';
import { groupsForCatalog } from './filters';
import { countsOf, LATEST_CHECKED, ONE, only, sortBy } from './reading';

const SORTS = ['name', 'url', 'is_online', 'uptime7', 'uptime30', 'uptime90', 'last_check', 'created_at'] as const;

/** The relays' table and a relay's page (US-D1…US-D16, US-D24): the database filters, sorts and pages them. */
export class RelaysCatalog implements RelaysCatalogPort {
    constructor(private readonly relays: RelaysRead) {}

    list(groups: VisitorGroups, sort: Sort<string>, page: Page): Promise<Result<PageOf<Relay>>> {
        return this.relays.list(groupsForCatalog<RelayCondition>(groups), sortBy(SORTS, sort), page);
    }

    counts(): Promise<Result<ListCounts>> {
        return countsOf(
            this.relays.list([[{ field: 'status', asked: 'is', values: ['online'] }]], LATEST_CHECKED, ONE),
            this.relays.list([], LATEST_CHECKED, ONE),
        );
    }

    relay(uuid: string): Promise<Result<Relay | null>> {
        return only(this.relays.list([[{ field: 'uuid', asked: 'is', values: [uuid] }]], LATEST_CHECKED, ONE));
    }

    checks(relayUuids: string[], page: Page): Promise<Result<PageOf<RelayCheck>>> {
        return this.relays.checks(relayUuids, page);
    }
}
