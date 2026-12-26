import type {
    Bot, BotCheck, BotDetails, BotsRead, ListCounts, Page, PageOf, Result, VisitorGroups,
    BotsCatalog as BotsCatalogPort, BotCondition } from '../ports';
import { groupsForCatalog } from './filters';
import { countsOf, ONE, only } from './reading';

/**
 * The bots' cards: what the database narrows is asked of it (US-C1…US-C15).
 */
export class BotsCatalog implements BotsCatalogPort {
    constructor(private readonly bots: BotsRead) {}

    list(groups: VisitorGroups, text: string, page: Page): Promise<Result<PageOf<Bot>>> {
        return this.bots.list(groupsForCatalog<BotCondition>(groups), text, page);
    }

    counts(): Promise<Result<ListCounts>> {
        return countsOf(
            this.bots.list([[{ field: 'status', asked: 'is', values: ['online'] }]], '', ONE),
            this.bots.list([], '', ONE),
        );
    }

    bot(uuid: string): Promise<Result<Bot | null>> {
        return only(this.bots.list([[{ field: 'uuid', asked: 'is', values: [uuid] }]], '', ONE));
    }

    details(uuid: string): Promise<Result<BotDetails | null>> {
        return this.bots.details(uuid);
    }

    checks(botUuids: string[], page: Page): Promise<Result<PageOf<BotCheck>>> {
        return this.bots.checks(botUuids, page);
    }
}
