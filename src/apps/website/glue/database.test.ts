import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BotCondition, Groups, ServerCondition } from '../../../components/website/ports/ports';
import { Bots, Servers } from './database';

type Row = Record<string, unknown>;

/**
 * The part of PostgREST the lists use, over rows in memory: what it is filtered by is kept, not applied; the orders it is asked for are applied the way the
 * database applies them (the keys in the order given), then the range; a range that starts past the last row is refused.
 */
class FakeQuery {
    private orders: { column: string; ascending: boolean; nullsFirst: boolean }[] = [];
    private lo = 0;
    private hi = Infinity;
    constructor(private readonly rows: Row[], private readonly filters: string[]) {}

    select() {
        return this;
    }
    or(filter: string) {
        this.filters.push(filter);
        return this;
    }
    not(column: string, operator: string, value: unknown) {
        this.filters.push(`${column}.not.${operator}.${value}`);
        return this;
    }

    order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
        const ascending = options?.ascending ?? true;
        this.orders.push({ column, ascending, nullsFirst: options?.nullsFirst ?? !ascending });
        return this;
    }
    range(from: number, to: number) {
        this.lo = from;
        this.hi = to;
        return this;
    }
    then<T>(resolve: (answer: { data: Row[] | null; count: number | null; error: { code: string; message: string } | null }) => T) {
        if (this.lo > 0 && this.lo >= this.rows.length) {
            return Promise.resolve(resolve({ data: null, count: null, error: { code: 'PGRST103', message: 'Requested range not satisfiable' } }));
        }
        const sorted = [...this.rows].sort((a, b) => {
            for (const { column, ascending, nullsFirst } of this.orders) {
                const [x, y] = [a[column] as string | boolean | null, b[column] as string | boolean | null];
                if (x === y) continue;
                if (x === null) return nullsFirst ? -1 : 1;
                if (y === null) return nullsFirst ? 1 : -1;
                return (x < y ? -1 : 1) * (ascending ? 1 : -1);
            }
            return 0;
        });
        return Promise.resolve(resolve({ data: sorted.slice(this.lo, this.hi + 1), count: sorted.length, error: null }));
    }
}

const clientOf = (rows: Row[], filters: string[] = []) => ({ from: () => new FakeQuery(rows, filters) }) as unknown as SupabaseClient;

const row = (name: string, lastCheck: string | null): Row => ({
    uuid: `uuid-${String.fromCharCode(200 - name.charCodeAt(0))}`, // the ids run against the names, so an order by id is not one by name
    address: `https://smp.example.com/a#${name}`, name, description: null, photo: null,
    is_online: true, uptime7: 1, uptime30: 1, uptime90: null, last_check: lastCheck, created_at: '2026-01-01T00:00:00',
});

const LATEST = '2026-11-25T10:00:00';
const EARLIER = '2026-11-25T09:00:00';
const rows = [row('d', EARLIER), row('c', LATEST), row('a', EARLIER), row('e', LATEST), row('b', EARLIER), row('0', null)];

const names = (answer: Awaited<ReturnType<Bots['list']>>) => (answer.ok ? answer.value.items.map(b => b.name) : []);

describe('the bots the database lists', () => {
    // US-C1
    it('come the most recently checked first, those checked at the same time by their names, A to Z, and those never checked last', async () => {
        const answer = await new Bots(clientOf(rows)).list([], '', { size: 12, number: 1 });
        expect(names(answer)).toEqual(['c', 'e', 'a', 'b', 'd', '0']);
    });

    // US-C11
    it('are each on one page only, the pages following the same order', async () => {
        const bots = new Bots(clientOf(rows));
        const pages = await Promise.all([1, 2, 3].map(number => bots.list([], '', { size: 2, number })));
        expect(pages.map(names)).toEqual([['c', 'e'], ['a', 'b'], ['d', '0']]);
        expect(pages[0].ok && pages[0].value.total).toBe(6);
    });

    // US-C11b
    it('are counted when the page is past the last', async () => {
        expect(await new Bots(clientOf(rows)).list([], '', { size: 12, number: 2 })).toEqual({ ok: true, value: { items: [], total: 6 } });
    });

    // US-C28
    it('have no uptime over a period with no check', async () => {
        const answer = await new Bots(clientOf(rows)).list([], '', { size: 1, number: 1 });
        expect(answer.ok && [answer.value.items[0].uptime30, answer.value.items[0].uptime90]).toEqual([1, null]);
    });

    // US-C6, US-C7
    it('are narrowed by the text, in the name or the description, and by the conditions', async () => {
        const filters: string[] = [];
        const groups: Groups<BotCondition> = [[{ field: 'status', asked: 'is', values: ['online'] }]];
        await new Bots(clientOf(rows, filters)).list(groups, 'echo', { size: 12, number: 1 });
        expect(filters).toEqual(['name.imatch."echo",description.imatch."echo"', 'and(or(is_online.is.true))']);
    });
});

describe('the conditions the servers are narrowed by, as PostgREST reads them', () => {
    beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-11-25T10:00:00Z') }); });
    afterEach(() => { vi.useRealTimers(); });

    const asked = async (groups: Groups<ServerCondition>) => {
        const filters: string[] = [];
        await new Servers(clientOf([], filters)).list(groups, { field: 'host', order: 'asc' }, { size: 50, number: 1 });
        return filters;
    };

    // US-B11…US-B21, US-B66, US-E5: what has no value in a field meets `not`, `lacks` and `nodata` alone
    it.each<[string, ServerCondition, string]>([
        ['a status', { field: 'status', asked: 'is', values: ['offline', 'unknown'] }, 'or(status.is.false,status.is.null)'],
        ['not a status', { field: 'status', asked: 'not', values: ['online'] }, 'and(status.not.is.true)'],
        ['no info page', { field: 'info_page_available', asked: 'is', values: [false] }, 'or(info_page_available.is.false)'],
        ['a complaints address', { field: 'complaints_address', asked: 'hasdata' }, 'complaints_address.not.is.null'],
        ['no complaints address', { field: 'complaints_address', asked: 'nodata' }, 'complaints_address.is.null'],
        ['a type', { field: 'protocol', asked: 'is', values: ['xftp'] }, 'protocol.in.("xftp")'],
        ['locations', { field: 'country', asked: 'is', values: ['DE', 'TOR'] }, 'country.in.("DE","TOR")'],
        ['not a location', { field: 'country', asked: 'not', values: ['DE'] }, 'or(country.is.null,country.not.in.("DE"))'],
        ['the servers labelled', { field: 'uuid', asked: 'is', values: ['a', 'b'] }, 'server_uuid.in.("a","b")'],
        ['none of no servers', { field: 'uuid', asked: 'is', values: [] }, 'and(server_uuid.is.null,server_uuid.not.is.null)'],
        ['any but no servers', { field: 'uuid', asked: 'not', values: [] }, 'or(server_uuid.is.null,server_uuid.not.is.null)'],
        ['a text', { field: 'host', asked: 'contains', text: 'example' }, 'host.imatch."example"'],
        ['not a text', { field: 'identity', asked: 'lacks', text: 'a' }, 'or(identity.is.null,identity.not.imatch."a")'],
        ['a text of signs, each for itself', { field: 'host', asked: 'contains', text: 'a.b*,)"\\' }, String.raw`host.imatch."a\\.b\\*,\\)\"\\\\"`],
        ['an uptime of at least a percent, as the table rounds it', { field: 'uptime30', asked: 'min', percent: 90 }, 'uptime30.gte.0.895'],
        ['an uptime below a percent', { field: 'uptime30', asked: 'below', percent: 90 }, 'uptime30.lt.0.895'],
        ['no uptime', { field: 'uptime7', asked: 'nodata' }, 'uptime7.is.null'],
        ['the last days, to the second', { field: 'last_check', asked: 'last', days: 2 }, 'last_check.gte."2026-11-23T10:00:00.000Z"'],
        ['longer ago', { field: 'created_at', asked: 'older', days: 7 }, 'created_at.lt."2026-11-18T10:00:00.000Z"'],
    ])('%s', async (_, condition, filter) => {
        expect(await asked([[condition]])).toEqual([`and(${filter})`]);
    });

    // US-E5, US-E5b
    it('are all met in a group, and one group is enough', async () => {
        const smp: ServerCondition = { field: 'protocol', asked: 'is', values: ['smp'] };
        const nodata: ServerCondition = { field: 'uptime7', asked: 'nodata' };
        expect(await asked([[smp, nodata], [nodata]])).toEqual(['and(protocol.in.("smp"),uptime7.is.null),and(uptime7.is.null)']);
    });

    // US-E9
    it('are none when no group asks for anything', async () => {
        expect(await asked([])).toEqual([]);
        expect(await asked([[], [{ field: 'uptime7', asked: 'nodata' }]])).toEqual([]);
    });
});

describe('the servers per location', () => {
    const counts = [
        { country: 'BR', status: false, servers: 1 }, { country: 'DE', status: true, servers: 3 },
        { country: 'DE', status: false, servers: 1 }, { country: 'JP', status: true, servers: 2 },
    ];

    // US-B1, US-B2, US-B16
    it('are one count for each location, online and offline, and no page cuts one in two', async () => {
        const servers = new Servers(clientOf(counts));
        expect(await servers.countries({ size: 2, number: 1 })).toEqual({ ok: true, value: {
            items: [{ country: 'BR', active: 0, inactive: 1 }, { country: 'DE', active: 3, inactive: 1 }], total: 3,
        } });
        expect(await servers.countries({ size: 2, number: 2 })).toEqual({ ok: true, value: {
            items: [{ country: 'JP', active: 2, inactive: 0 }], total: 3,
        } });
    });
});
