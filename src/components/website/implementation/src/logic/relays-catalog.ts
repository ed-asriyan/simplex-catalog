import type {
    ListCounts, Page, PageOf, Relay, RelayCheck, RelaysRead, Result, Sort, VisitorGroups,
    RelaysCatalog as RelaysCatalogPort } from '../ports';

/** The relays' table and a relay's page (US-D1…US-D16, US-D24): the database filters, sorts and pages them. */
export class RelaysCatalog implements RelaysCatalogPort {
    constructor(private readonly relays: RelaysRead) {}

    list(_groups: VisitorGroups, _sort: Sort<string>, _page: Page): Promise<Result<PageOf<Relay>>> {
        throw new Error('todo');
    }

    counts(): Promise<Result<ListCounts>> {
        throw new Error('todo');
    }

    relay(_uuid: string): Promise<Result<Relay | null>> {
        throw new Error('todo');
    }

    checks(relayUuids: string[], page: Page): Promise<Result<PageOf<RelayCheck>>> {
        return this.relays.checks(relayUuids, page);
    }
}
