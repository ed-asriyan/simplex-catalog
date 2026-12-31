// In-memory fakes of the outbound ports, for the logic's tests. A fake that has `failure` set answers every call
// with that error, as an adapter does when what is behind it fails.

import type {
    Bot, BotCheck, BotCondition, BotDetails, BotsRead, Clipboard, CountryCount, Files, Groups, Labels, ListName, Page,
    PageOf, Relay, RelayCheck, RelayCondition, RelaysRead, RelaysSortField, Result, Server, ServerCheck,
    ServerCondition, ServersRead, ServersSortField, Sort, Submission, TableName, VisitorStorage, WorldMap,
    WorldTopology,
} from '../ports';

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const err = (error: string): Result<never> => ({ ok: false, error });

export function unwrap<T>(result: Result<T>): T {
    if (!result.ok) throw new Error(`expected ok, got error: ${result.error}`);
    return result.value;
}

export function pageOf<T>(all: T[], page: Page): PageOf<T> {
    const start = page.size * (page.number - 1);
    return { items: all.slice(start, start + page.size), total: all.length };
}

export const server = (uuid: string, over: Partial<Server> = {}): Server => ({
    uuid,
    protocol: 'smp',
    host: `${uuid}.example.com`,
    port: null,
    identity: `identity-${uuid}`,
    status: true,
    country: 'DE',
    infoPageAvailable: false,
    uptime7: 1,
    uptime30: 1,
    uptime90: 1,
    lastCheck: new Date('2026-11-25T10:00:00Z'),
    createdAt: new Date('2026-01-01T00:00:00Z'),
    complaintsAddress: null,
    ...over,
});

export const bot = (uuid: string, over: Partial<Bot> = {}): Bot => ({
    uuid,
    address: `https://smp.example.com/a#${uuid}`,
    name: `Bot ${uuid}`,
    description: null,
    photo: null,
    status: true,
    uptime7: 1,
    uptime30: 1,
    uptime90: 1,
    lastCheck: new Date('2026-11-25T10:00:00Z'),
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...over,
});

export const relay = (uuid: string, over: Partial<Relay> = {}): Relay => ({
    uuid,
    url: `https://${uuid}.example.com/r#key`,
    name: `Relay ${uuid}`,
    photo: null,
    status: true,
    uptime7: 1,
    uptime30: 1,
    uptime90: 1,
    lastCheck: new Date('2026-11-25T10:00:00Z'),
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...over,
});

/**
 * Whether the backend's groups let the item through, by its id and its status; what else they ask, the database's own
 * tests are of, and it lets everything through here.
 */
const lets = (item: { uuid: string; status: boolean | null }, groups: Groups<ServerCondition | BotCondition | RelayCondition>): boolean => {
    const status = item.status === null ? 'unknown' : item.status ? 'online' : 'offline';
    return groups.length === 0 || groups.some(group => group.every(condition => {
        if (condition.field === 'uuid') return condition.values.includes(item.uuid) === (condition.asked === 'is');
        if (condition.field === 'status') return (condition.values as string[]).includes(status) === (condition.asked === 'is');
        return true;
    }));
};

export class FakeServersRead implements ServersRead {
    servers: Server[] = [];
    serverChecks: ServerCheck[] = [];
    countryCounts: CountryCount[] = [];
    identityCount = 0;
    failure: string | null = null;
    listCalls: { groups: Groups<ServerCondition>; sort: Sort<ServersSortField>; page: Page }[] = [];
    identityCalls: { identity: string; except: string }[] = [];

    async list(groups: Groups<ServerCondition>, sort: Sort<ServersSortField>, page: Page): Promise<Result<PageOf<Server>>> {
        this.listCalls.push({ groups, sort, page });
        if (this.failure) return err(this.failure);
        return ok(pageOf(this.servers.filter(s => lets(s, groups)), page));
    }

    async checks(serverUuids: string[], page: Page): Promise<Result<PageOf<ServerCheck>>> {
        if (this.failure) return err(this.failure);
        return ok(pageOf(this.serverChecks.filter(c => serverUuids.includes(c.serverUuid)), page));
    }

    async countWithIdentity(identity: string, except: string): Promise<Result<number>> {
        this.identityCalls.push({ identity, except });
        if (this.failure) return err(this.failure);
        return ok(this.identityCount);
    }

    async countries(page: Page): Promise<Result<PageOf<CountryCount>>> {
        if (this.failure) return err(this.failure);
        return ok(pageOf(this.countryCounts, page));
    }
}

export class FakeBotsRead implements BotsRead {
    bots: Bot[] = [];
    botDetails: BotDetails[] = [];
    botChecks: BotCheck[] = [];
    failure: string | null = null;
    listCalls: { groups: Groups<BotCondition>; text: string; page: Page }[] = [];

    async list(groups: Groups<BotCondition>, text: string, page: Page): Promise<Result<PageOf<Bot>>> {
        this.listCalls.push({ groups, text, page });
        if (this.failure) return err(this.failure);
        return ok(pageOf(this.bots.filter(b => lets(b, groups)).filter(b => b.name.includes(text)), page));
    }

    async details(botUuid: string): Promise<Result<BotDetails | null>> {
        if (this.failure) return err(this.failure);
        return ok(this.botDetails.find(d => d.botUuid === botUuid) ?? null);
    }

    async checks(botUuids: string[], page: Page): Promise<Result<PageOf<BotCheck>>> {
        if (this.failure) return err(this.failure);
        return ok(pageOf(this.botChecks.filter(c => botUuids.includes(c.botUuid)), page));
    }
}

export class FakeRelaysRead implements RelaysRead {
    relays: Relay[] = [];
    relayChecks: RelayCheck[] = [];
    failure: string | null = null;
    listCalls: { groups: Groups<RelayCondition>; sort: Sort<RelaysSortField>; page: Page }[] = [];

    async list(groups: Groups<RelayCondition>, sort: Sort<RelaysSortField>, page: Page): Promise<Result<PageOf<Relay>>> {
        this.listCalls.push({ groups, sort, page });
        if (this.failure) return err(this.failure);
        return ok(pageOf(this.relays.filter(r => lets(r, groups)), page));
    }

    async checks(relayUuids: string[], page: Page): Promise<Result<PageOf<RelayCheck>>> {
        if (this.failure) return err(this.failure);
        return ok(pageOf(this.relayChecks.filter(c => relayUuids.includes(c.relayUuid)), page));
    }
}

export class FakeSubmission implements Submission {
    /** What the backend answers, by what was entered; anything else it takes. */
    answers = new Map<string, string>();
    entered: { kind: 'server' | 'bot' | 'relay'; text: string }[] = [];

    private answer(kind: 'server' | 'bot' | 'relay', text: string): Result<void> {
        this.entered.push({ kind, text });
        const error = this.answers.get(text);
        return error === undefined ? ok(undefined) : err(error);
    }

    async addServer(uri: string) { return this.answer('server', uri); }
    async addBot(url: string) { return this.answer('bot', url); }
    async addRelay(url: string) { return this.answer('relay', url); }
}

export class FakeStorage implements VisitorStorage {
    filters = new Map<ListName, unknown>();
    labels: Labels | null = null;
    theme: unknown = null;
    hidden = new Map<TableName, unknown>();
    loadFailure: string | null = null;
    saveFailure: string | null = null;
    labelSaves: Labels[] = [];

    loadFilters(list: ListName): Result<unknown | null> {
        if (this.loadFailure) return err(this.loadFailure);
        return ok(this.filters.has(list) ? this.filters.get(list) : null);
    }

    saveFilters(list: ListName, filters: unknown): Result<void> {
        if (this.saveFailure) return err(this.saveFailure);
        // What the browser keeps is text, so what comes back is what the text holds.
        this.filters.set(list, JSON.parse(JSON.stringify(filters)));
        return ok(undefined);
    }

    savedFilters = new Map<ListName, unknown>();

    removeFilters(list: ListName): Result<void> {
        if (this.saveFailure) return err(this.saveFailure);
        this.filters.delete(list);
        return ok(undefined);
    }

    loadSavedFilters(list: ListName): Result<unknown | null> {
        if (this.loadFailure) return err(this.loadFailure);
        return ok(this.savedFilters.has(list) ? this.savedFilters.get(list) : null);
    }

    saveSavedFilters(list: ListName, filters: unknown): Result<void> {
        if (this.saveFailure) return err(this.saveFailure);
        this.savedFilters.set(list, JSON.parse(JSON.stringify(filters)));
        return ok(undefined);
    }

    loadLabels(): Result<Labels | null> {
        if (this.loadFailure) return err(this.loadFailure);
        return ok(this.labels);
    }

    saveLabels(labels: Labels): Result<void> {
        if (this.saveFailure) return err(this.saveFailure);
        this.labels = JSON.parse(JSON.stringify(labels));
        this.labelSaves.push(JSON.parse(JSON.stringify(labels)));
        return ok(undefined);
    }

    loadTheme(): Result<unknown | null> {
        if (this.loadFailure) return err(this.loadFailure);
        return ok(this.theme);
    }

    saveTheme(theme: string): Result<void> {
        if (this.saveFailure) return err(this.saveFailure);
        this.theme = theme;
        return ok(undefined);
    }

    loadHiddenColumns(table: TableName): Result<unknown | null> {
        if (this.loadFailure) return err(this.loadFailure);
        return ok(this.hidden.get(table) ?? null);
    }

    saveHiddenColumns(table: TableName, columns: string[]): Result<void> {
        if (this.saveFailure) return err(this.saveFailure);
        this.hidden.set(table, [...columns]);
        return ok(undefined);
    }
}

export class FakeClipboard implements Clipboard {
    copied: string[] = [];
    failure: string | null = null;

    async copy(text: string): Promise<Result<void>> {
        if (this.failure) return err(this.failure);
        this.copied.push(text);
        return ok(undefined);
    }
}

export class FakeFiles implements Files {
    saved: { name: string; contents: string; type: string }[] = [];
    /** What the visitor chooses next: a text, `null` for none, or an error. */
    chosen: Result<string | null> = ok(null);
    opened: string[] = [];

    save(name: string, contents: string, type: string): void {
        this.saved.push({ name, contents, type });
    }

    async open(type: string): Promise<Result<string | null>> {
        this.opened.push(type);
        return this.chosen;
    }
}

export class FakeWorldMap implements WorldMap {
    topology: Result<WorldTopology> = ok({ type: 'Topology', objects: { countries: {} }, arcs: [] });

    async countries(): Promise<Result<WorldTopology>> {
        return this.topology;
    }
}
