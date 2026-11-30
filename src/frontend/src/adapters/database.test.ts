import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { SupabaseBots } from './database';

type Row = Record<string, unknown>;

/**
 * The part of PostgREST the bots' list uses, over rows in memory: the orders it is asked for are applied the way the
 * database applies them (the keys in the order given, a missing value last when ascending), then the range.
 */
class FakeQuery {
    private orders: { column: string; ascending: boolean }[] = [];
    private lo = 0;
    private hi = Infinity;
    constructor(private readonly rows: Row[], private readonly head: boolean) {}

    eq() { return this; }
    neq() { return this; }
    in() { return this; }
    or() { return this; }
    gte() { return this; }
    order(column: string, options?: { ascending?: boolean }) {
        this.orders.push({ column, ascending: options?.ascending ?? true });
        return this;
    }
    range(from: number, to: number) {
        this.lo = from;
        this.hi = to;
        return this;
    }
    then<T>(resolve: (answer: { data: Row[] | null; count: number; error: null }) => T) {
        const sorted = [...this.rows].sort((a, b) => {
            for (const { column, ascending } of this.orders) {
                const [x, y] = [a[column] as string | boolean | null, b[column] as string | boolean | null];
                if (x === y) continue;
                if (x === null) return 1;
                if (y === null) return -1;
                return (x < y ? -1 : 1) * (ascending ? 1 : -1);
            }
            return 0;
        });
        return Promise.resolve(resolve({ data: this.head ? null : sorted.slice(this.lo, this.hi + 1), count: sorted.length, error: null }));
    }
}

const clientOf = (rows: Row[]) =>
    ({ from: () => ({ select: (_: string, options: { head: boolean }) => new FakeQuery(rows, options.head) }) }) as unknown as SupabaseClient;

const row = (name: string, lastCheck: string): Row => ({
    uuid: `uuid-${String.fromCharCode(200 - name.charCodeAt(0))}`, // the ids run against the names, so an order by id is not one by name
     address: `https://smp.example.com/a#${name}`, name, description: null, photo: null,
    is_online: true, uptime7: 1, uptime30: 1, uptime90: 1, last_check: lastCheck, created_at: '2026-01-01T00:00:00',
});

const LATEST = '2026-11-25T10:00:00';
const EARLIER = '2026-11-25T09:00:00';
const rows = [row('d', EARLIER), row('c', LATEST), row('a', EARLIER), row('e', LATEST), row('b', EARLIER)];

describe('the bots the database lists', () => {
    // US-C1
    it('come the most recently checked first, and those checked at the same time by their names, A to Z', async () => {
        const bots = new SupabaseBots(clientOf(rows));
        const answer = await bots.list({}, { field: 'lastCheck', order: 'desc' }, { size: 12, number: 1 });
        expect(answer.ok && answer.value.items.map(b => b.name)).toEqual(['c', 'e', 'a', 'b', 'd']);
    });

    // US-C11
    it('are each on one page only, the pages following the same order', async () => {
        const bots = new SupabaseBots(clientOf(rows));
        const sort = { field: 'lastCheck', order: 'desc' } as const;
        const first = await bots.list({}, sort, { size: 2, number: 1 });
        const second = await bots.list({}, sort, { size: 2, number: 2 });
        const third = await bots.list({}, sort, { size: 2, number: 3 });
        const names = (answer: typeof first) => (answer.ok ? answer.value.items.map(b => b.name) : []);
        expect([names(first), names(second), names(third)]).toEqual([['c', 'e'], ['a', 'b'], ['d']]);
        expect(first.ok && first.value.total).toBe(5);
    });
});
