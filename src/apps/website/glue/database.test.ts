import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { Bots } from './database';

type Row = Record<string, unknown>;

/**
 * The part of PostgREST the bots' list uses, over rows in memory: the orders it is asked for are applied the way the
 * database applies them (the keys in the order given), then the range; a range that starts past the last row is refused.
 */
class FakeQuery {
    private orders: { column: string; ascending: boolean; nullsFirst: boolean }[] = [];
    private lo = 0;
    private hi = Infinity;
    constructor(private readonly rows: Row[]) {}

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

const clientOf = (rows: Row[], calls: unknown[] = []) =>
    ({ rpc: (...call: unknown[]) => { calls.push(call); return new FakeQuery(rows); } }) as unknown as SupabaseClient;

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
    it('are asked for by the conditions and the text, as they are', async () => {
        const calls: unknown[] = [];
        const groups = [[{ field: 'status' as const, asked: 'is' as const, values: ['online' as const] }]];
        await new Bots(clientOf(rows, calls)).list(groups, 'echo', { size: 12, number: 1 });
        expect(calls).toEqual([['find_bots', { groups, text: 'echo' }, { count: 'exact' }]]);
    });
});
