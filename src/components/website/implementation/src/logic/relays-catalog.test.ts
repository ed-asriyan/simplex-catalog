import { beforeEach, expect, it } from 'vitest';
import type { Sort, VisitorCondition } from '../ports';
import { FakeRelaysRead, relay, unwrap } from './fakes';
import { RelaysCatalog } from './relays-catalog';

const sort: Sort<string> = { field: 'is_online', order: 'desc' };
const page = { size: 2, number: 1 };

let read: FakeRelaysRead;
let catalog: RelaysCatalog;

beforeEach(() => {
    read = new FakeRelaysRead();
    catalog = new RelaysCatalog(read);
});

const is = (field: string, asked: string, ...values: string[]): VisitorCondition => ({ field, asked, values });

// US-D12, US-D13
it('gives the page of the relays asked for, and how many there are in all, also past the last page', async () => {
    read.relays = [relay('a'), relay('b'), relay('c')];
    const first = unwrap(await catalog.list([], sort, page));
    expect(first.items.map(r => r.uuid)).toEqual(['a', 'b']);
    expect(first.total).toBe(3);
    expect(unwrap(await catalog.list([], sort, { size: 2, number: 3 }))).toEqual({ items: [], total: 3 });
    expect(read.listCalls.length).toBe(2);
});

// US-D6, US-D7, US-D8, US-D9
it('asks the database for the conditions', async () => {
    await catalog.list([
        [is('status', 'is', 'online'), is('name', 'contains', 'Relay'), is('address', 'lacks', 'example')],
        [is('uptime90', 'below', '50'), is('uptime7', 'nodata'), is('checked', 'older', '1'), is('added', 'last', '30')],
    ], sort, page);
    expect(read.listCalls[0].groups).toEqual([
        [{ field: 'status', asked: 'is', values: ['online'] }, { field: 'name', asked: 'contains', text: 'Relay' }, { field: 'url', asked: 'lacks', text: 'example' }],
        [{ field: 'uptime90', asked: 'below', percent: 50 }, { field: 'uptime7', asked: 'nodata' }, { field: 'last_check', asked: 'older', days: 1 }, { field: 'created_at', asked: 'last', days: 30 }],
    ]);
});

// US-D11
it('asks the database for the sort, by each column', async () => {
    for (const field of ['name', 'url', 'is_online', 'uptime7', 'uptime30', 'uptime90', 'last_check', 'created_at']) {
        await catalog.list([], { field, order: 'asc' }, page);
        expect(read.listCalls.at(-1)!.sort).toEqual({ field, order: 'asc' });
    }
});

// US-D11: an address can hold anything, and the database refuses a column it does not have
it('sorts by the latest checked first when the address sorts by what is no column of the table', async () => {
    await catalog.list([], { field: 'nonsense', order: 'asc' }, page);
    expect(read.listCalls.at(-1)!.sort).toEqual({ field: 'last_check', order: 'desc' });
});

// US-D1
it('counts the relays online and in all, whatever the list is narrowed by, without reading them', async () => {
    read.relays = [relay('a'), relay('b', { status: false }), relay('c')];
    expect(unwrap(await catalog.counts())).toEqual({ online: 2, all: 3 });
    for (const call of read.listCalls) expect(call.page.size).toBe(1);
});

// US-D16
it('gives the relay of an id, and null for one the catalog lists none of', async () => {
    read.relays = [relay('a'), relay('b')];
    expect(unwrap(await catalog.relay('b'))?.uuid).toBe('b');
    expect(unwrap(await catalog.relay('nobody'))).toBeNull();
});

// US-D24
it('gives the page of the checks of the relays asked for', async () => {
    const at = new Date('2026-11-25T10:00:00Z');
    read.relayChecks = [
        { uuid: 'c1', relayUuid: 'a', status: true, createdAt: at },
        { uuid: 'c2', relayUuid: 'b', status: true, createdAt: at },
    ];
    expect(unwrap(await catalog.checks(['a'], page)).items.map(c => c.uuid)).toEqual(['c1']);
});

// US-D1
it('gives an error, and does not throw, whenever the backend fails', async () => {
    read.failure = 'network down';
    const failed = { ok: false, error: 'network down' };
    expect(await catalog.list([], sort, page)).toEqual(failed);
    expect(await catalog.counts()).toEqual(failed);
    expect(await catalog.relay('a')).toEqual(failed);
    expect(await catalog.checks(['a'], page)).toEqual(failed);
});
