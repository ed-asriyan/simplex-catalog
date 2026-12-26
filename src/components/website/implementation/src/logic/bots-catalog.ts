import type {
    Bot, BotCheck, BotDetails, BotsRead, ListCounts, Page, PageOf, Result, VisitorGroups,
    BotsCatalog as BotsCatalogPort } from '../ports';

/**
 * The bots' cards: what the database narrows is asked of it (US-C1…US-C15).
 */
export class BotsCatalog implements BotsCatalogPort {
    constructor(private readonly bots: BotsRead) {}

    list(_groups: VisitorGroups, _text: string, _page: Page): Promise<Result<PageOf<Bot>>> {
        throw new Error('todo');
    }

    counts(): Promise<Result<ListCounts>> {
        throw new Error('todo');
    }

    bot(_uuid: string): Promise<Result<Bot | null>> {
        throw new Error('todo');
    }

    details(uuid: string): Promise<Result<BotDetails | null>> {
        return this.bots.details(uuid);
    }

    checks(botUuids: string[], page: Page): Promise<Result<PageOf<BotCheck>>> {
        return this.bots.checks(botUuids, page);
    }
}
