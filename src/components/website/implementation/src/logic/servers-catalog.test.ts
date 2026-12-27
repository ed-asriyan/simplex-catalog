import { beforeEach, describe, expect, it } from 'vitest';
import type { Environment, ServerCondition, Sort, VisitorCondition, VisitorGroups } from '../ports';
import { FakeFiles, FakeServersRead, FakeStorage, server, unwrap } from './fakes';
import { ServerLabels } from './server-labels';
import { ServersCatalog } from './servers-catalog';

const environment: Environment = { host: 'simplex-catalog.asriyan.me', now: () => new Date('2026-11-25T10:00:00Z') };
const byHost: Sort<string> = { field: 'host', order: 'asc' };
const page = { size: 10, number: 1 };

let read: FakeServersRead;
let labels: ServerLabels;
let catalog: ServersCatalog;

beforeEach(() => {
    read = new FakeServersRead();
    labels = new ServerLabels(new FakeStorage(), new FakeFiles(), environment);
    catalog = new ServersCatalog(read, labels);
});

const is = (field: string, asked: string, ...values: string[]): VisitorCondition => ({ field, asked, values });

/** What the database is asked for when the list is narrowed by the groups. */
async function askedFor(groups: VisitorGroups) {
    unwrap(await catalog.list(groups, byHost, page));
    return read.listCalls.at(-1)!.groups;
}
const askedOf = async (condition: VisitorCondition): Promise<ServerCondition> => (await askedFor([[condition]]))[0][0];

describe('the conditions, as the database is asked for them', () => {
    // US-B11, US-B12
    it('of a text: the host and the identity, as typed', async () => {
        expect(await askedOf(is('host', 'contains', 'Example_1'))).toEqual({ field: 'host', asked: 'contains', text: 'Example_1' });
        expect(await askedOf(is('identity', 'contains', '64jc'))).toEqual({ field: 'identity', asked: 'contains', text: '64jc' });
        expect(await askedOf(is('host', 'lacks', 'example'))).toEqual({ field: 'host', asked: 'lacks', text: 'example' });
    });

    // US-B13
    it('of the type', async () => {
        expect(await askedOf(is('type', 'is', 'smp'))).toEqual({ field: 'protocol', asked: 'is', values: ['smp'] });
        expect(await askedOf(is('type', 'not', 'xftp'))).toEqual({ field: 'protocol', asked: 'not', values: ['xftp'] });
    });

    // US-B14, US-B14b
    it('of the status, Unknown too', async () => {
        expect(await askedOf(is('status', 'is', 'online'))).toEqual({ field: 'status', asked: 'is', values: ['online'] });
        expect(await askedOf(is('status', 'not', 'offline', 'unknown'))).toEqual({ field: 'status', asked: 'not', values: ['offline', 'unknown'] });
    });

    // US-B15
    it('of the info page', async () => {
        expect(await askedOf(is('info', 'is', 'yes'))).toEqual({ field: 'info_page_available', asked: 'is', values: [true] });
        expect(await askedOf(is('info', 'is', 'no'))).toEqual({ field: 'info_page_available', asked: 'is', values: [false] });
    });

    // US-B66
    it('of the complaints address: whether the server has one, whatever it is', async () => {
        expect(await askedOf(is('complaints', 'is', 'yes'))).toEqual({ field: 'complaints_address', asked: 'hasdata' });
        expect(await askedOf(is('complaints', 'is', 'no'))).toEqual({ field: 'complaints_address', asked: 'nodata' });
    });

    // US-B66, US-E5b
    it('of the complaints address beside others, in its group alone', async () => {
        expect(await askedFor([[is('status', 'is', 'online'), is('complaints', 'is', 'no')], [is('complaints', 'is', 'yes')]])).toEqual([
            [{ field: 'status', asked: 'is', values: ['online'] }, { field: 'complaints_address', asked: 'nodata' }],
            [{ field: 'complaints_address', asked: 'hasdata' }],
        ]);
    });

    // US-B17, US-B18, US-B25, US-B26
    it('of the location, by the codes the catalog has', async () => {
        expect(await askedOf(is('location', 'is', 'de', 'fr'))).toEqual({ field: 'country', asked: 'is', values: ['DE', 'FR'] });
        expect(await askedOf(is('location', 'not', 'tor', 'yggdrasil', 'i2p'))).toEqual({ field: 'country', asked: 'not', values: ['TOR', 'YGGDRASIL', 'I2P'] });
    });

    // US-B21
    it('of the uptime over each period', async () => {
        expect(await askedOf(is('uptime7', 'min', '90'))).toEqual({ field: 'uptime7', asked: 'min', percent: 90 });
        expect(await askedOf(is('uptime30', 'below', '0'))).toEqual({ field: 'uptime30', asked: 'below', percent: 0 });
        expect(await askedOf(is('uptime90', 'nodata'))).toEqual({ field: 'uptime90', asked: 'nodata' });
    });

    // US-B10
    it('of the last check and of when it was added', async () => {
        expect(await askedOf(is('checked', 'older', '2'))).toEqual({ field: 'last_check', asked: 'older', days: 2 });
        expect(await askedOf(is('added', 'last', '7'))).toEqual({ field: 'created_at', asked: 'last', days: 7 });
    });

    // US-E5b
    it('in the groups the visitor put them in', async () => {
        expect(await askedFor([[is('type', 'is', 'smp'), is('status', 'is', 'online')], [is('host', 'contains', 'a')]])).toEqual([
            [{ field: 'protocol', asked: 'is', values: ['smp'] }, { field: 'status', asked: 'is', values: ['online'] }],
            [{ field: 'host', asked: 'contains', text: 'a' }],
        ]);
    });

    // US-E9
    it('and with none, for everything', async () => {
        expect(await askedFor([])).toEqual([]);
    });
});

describe('a condition on the labels', () => {
    beforeEach(() => {
        read.servers = ['a', 'b', 'c', 'd'].map(uuid => server(uuid));
        // `c` has both.
        for (const uuid of ['a', 'c']) labels.toggle(uuid, 'added');
        for (const uuid of ['b', 'c']) labels.toggle(uuid, 'ignored');
    });
    const found = async (...conditions: VisitorCondition[]) =>
        unwrap(await catalog.list([conditions], byHost, page)).items.map(s => s.uuid);

    // US-B20
    it('finds the servers with the label, or without it', async () => {
        expect(await found(is('label', 'is', 'added'))).toEqual(['a', 'c']);
        expect(await found(is('label', 'not', 'added'))).toEqual(['b', 'd']);
        expect(await found(is('label', 'is', 'added', 'ignored'))).toEqual(['a', 'b', 'c']);
        expect(await found(is('label', 'not', 'added', 'ignored'))).toEqual(['d']);
    });

    // US-B20
    it('finds with None those the visitor did not label, beside those with another label', async () => {
        expect(await found(is('label', 'is', 'none'))).toEqual(['d']);
        expect(await found(is('label', 'not', 'none'))).toEqual(['a', 'b', 'c']);
        expect(await found(is('label', 'is', 'none', 'ignored'))).toEqual(['b', 'c', 'd']);
        expect(await found(is('label', 'not', 'none', 'ignored'))).toEqual(['a']);
        expect(await found(is('label', 'is', 'none', 'added', 'ignored'))).toEqual(['a', 'b', 'c', 'd']);
    });

    // US-B20
    it('finds no server with a label the visitor gave none, and every server without it', async () => {
        labels.replace({ added: [], ignored: [] });
        expect(await found(is('label', 'is', 'added'))).toEqual([]);
        expect(await found(is('label', 'not', 'added'))).toEqual(['a', 'b', 'c', 'd']);
        expect(await found(is('label', 'is', 'none'))).toEqual(['a', 'b', 'c', 'd']);
        expect(await found(is('label', 'not', 'none'))).toEqual([]);
    });

    // US-B38
    it('is on the labels as they are now', async () => {
        labels.markAdded('d');
        expect(await found(is('label', 'is', 'added'))).toEqual(['a', 'c', 'd']);
    });

    // US-B20
    it('stands with the others of its group', async () => {
        read.servers[0] = server('a', { status: false });
        expect(await found(is('label', 'is', 'added'), is('status', 'is', 'online'))).toEqual(['c']);
    });
});

describe('the sort and the page', () => {
    // US-B27, US-B22b
    it('are what the database is asked for, by each column', async () => {
        for (const field of ['host', 'protocol', 'country', 'status', 'uptime7', 'uptime30', 'uptime90', 'last_check', 'created_at']) {
            for (const order of ['asc', 'desc'] as const) {
                await catalog.list([], { field, order }, page);
                expect(read.listCalls.at(-1)!.sort).toEqual({ field, order });
            }
        }
    });

    // US-B22b: an address can hold anything, and the database refuses a column it does not have
    it('is the latest checked first when the address sorts by what is no column of the table', async () => {
        for (const field of ['info_page_available', 'identity', 'nonsense', '']) {
            await catalog.list([], { field, order: 'asc' }, page);
            expect(read.listCalls.at(-1)!.sort, field).toEqual({ field: 'last_check', order: 'desc' });
        }
    });

    // US-B28, US-B29
    it('give the page asked for and how many servers there are in all, and read nothing but that page', async () => {
        read.servers = Array.from({ length: 1203 }, (_, i) => server(`s${i}`));
        const third = unwrap(await catalog.list([], byHost, { size: 20, number: 3 }));
        expect(third.items.map(s => s.uuid)).toEqual(Array.from({ length: 20 }, (_, i) => `s${40 + i}`));
        expect(third.total).toBe(1203);
        expect(read.listCalls.map(call => call.page)).toEqual([{ size: 20, number: 3 }]);
    });

    // US-B29
    it('give no server for a page past the last, and still the total', async () => {
        read.servers = [server('a')];
        expect(unwrap(await catalog.list([], byHost, { size: 10, number: 2 }))).toEqual({ items: [], total: 1 });
    });
});

describe('a server, its checks, its identity and the counts', () => {
    // US-B40
    it('gives the server of an id, and null for an id the catalog has none of (US-B42)', async () => {
        read.servers = [server('a'), server('b')];
        expect(unwrap(await catalog.server('b'))?.uuid).toBe('b');
        expect(unwrap(await catalog.server('nobody'))).toBeNull();
    });

    // US-B40
    it('counts the other servers of the identity, the server itself not counted', async () => {
        read.identityCount = 2;
        expect(unwrap(await catalog.othersWithIdentity(server('a', { identity: '64jc' })))).toBe(2);
        expect(read.identityCalls).toEqual([{ identity: '64jc', except: 'a' }]);
    });

    // US-B35
    it('gives the page of the checks of the servers asked for', async () => {
        const at = new Date('2026-11-25T10:00:00Z');
        read.serverChecks = [
            { uuid: 'c1', serverUuid: 'a', status: true, createdAt: at },
            { uuid: 'c2', serverUuid: 'b', status: false, createdAt: at },
        ];
        const page = unwrap(await catalog.checks(['a'], { size: 10, number: 1 }));
        expect(page.items.map(c => c.uuid)).toEqual(['c1']);
        expect(page.total).toBe(1);
    });

    // US-B1
    it('gives the page of the counts per location', async () => {
        read.countryCounts = [{ country: 'DE', active: 3, inactive: 1 }, { country: 'JP', active: 1, inactive: 0 }];
        const page = unwrap(await catalog.countries({ size: 1, number: 2 }));
        expect(page).toEqual({ items: [{ country: 'JP', active: 1, inactive: 0 }], total: 2 });
    });
});

describe('a failure of the backend', () => {
    // US-B5, US-B40
    it('is an error of every call, and not thrown', async () => {
        read.failure = 'network down';
        const failed = { ok: false, error: 'network down' };
        expect(await catalog.list([], byHost, page)).toEqual(failed);
        expect(await catalog.server('a')).toEqual(failed);
        expect(await catalog.checks(['a'], page)).toEqual(failed);
        expect(await catalog.othersWithIdentity(server('a'))).toEqual(failed);
        expect(await catalog.countries(page)).toEqual(failed);
    });
});
