import { beforeEach, expect, it } from 'vitest';
import type { VisitorCondition } from '../ports';
import { BotsCatalog } from './bots-catalog';
import { bot, FakeBotsRead, unwrap } from './fakes';

const page = { size: 2, number: 1 };

let read: FakeBotsRead;
let catalog: BotsCatalog;

beforeEach(() => {
    read = new FakeBotsRead();
    catalog = new BotsCatalog(read);
});

const is = (field: string, asked: string, ...values: string[]): VisitorCondition => ({ field, asked, values });

// US-C11, US-C11b
it('gives the page of the bots asked for, and how many there are in all, also past the last page', async () => {
    read.bots = [bot('a'), bot('b'), bot('c')];
    const first = unwrap(await catalog.list([], '', page));
    expect(first.items.map(b => b.uuid)).toEqual(['a', 'b']);
    expect(first.total).toBe(3);
    expect(unwrap(await catalog.list([], '', { size: 2, number: 2 })).items.map(b => b.uuid)).toEqual(['c']);
    expect(unwrap(await catalog.list([], '', { size: 2, number: 3 }))).toEqual({ items: [], total: 3 });
    expect(read.listCalls.length).toBe(3);
});

// US-C6, US-C7, US-C7b, US-C7c
it('asks the database for the conditions and the text', async () => {
    await catalog.list([
        [is('status', 'is', 'offline', 'unknown'), is('uptime30', 'min', '90')],
        [is('uptime7', 'nodata'), is('checked', 'last', '2'), is('added', 'older', '7')],
    ], 'echo', page);
    expect(read.listCalls).toEqual([{
        groups: [
            [{ field: 'status', asked: 'is', values: ['offline', 'unknown'] }, { field: 'uptime30', asked: 'min', percent: 90 }],
            [{ field: 'uptime7', asked: 'nodata' }, { field: 'last_check', asked: 'last', days: 2 }, { field: 'created_at', asked: 'older', days: 7 }],
        ],
        text: 'echo',
        page,
    }]);
});

// US-C8, US-C30
it('gives a total of 0 when the search and the filters find no bot, and all of them once they are cleared', async () => {
    read.bots = Array.from({ length: 14 }, (_, i) => bot(`b${i}`));
    expect(unwrap(await catalog.list([], 'nothing like it', page))).toEqual({ items: [], total: 0 });
    expect(unwrap(await catalog.list([], '', page)).total).toBe(14);
});

// US-C1
it('counts the bots online and in all, whatever the list is narrowed by, without reading them', async () => {
    read.bots = [bot('a'), bot('b', { status: false }), bot('c', { status: null }), bot('d')];
    await catalog.list([[is('status', 'is', 'offline')]], 'b', page);
    read.listCalls = [];
    expect(unwrap(await catalog.counts())).toEqual({ online: 2, all: 4 });
    for (const call of read.listCalls) expect(call.page.size).toBe(1);
});

// US-C12
it('gives the bot of an id, and its details', async () => {
    read.bots = [bot('a'), bot('b')];
    read.botDetails = [{ botUuid: 'b', greetingMessage: 'Hello', commands: [{ keyword: '/help', label: 'Help' }] }];
    expect(unwrap(await catalog.bot('b'))?.uuid).toBe('b');
    expect(unwrap(await catalog.details('b'))?.greetingMessage).toBe('Hello');
});

// US-C15
it('gives null for a bot nobody has added', async () => {
    read.bots = [bot('a')];
    expect(unwrap(await catalog.bot('nobody'))).toBeNull();
    expect(unwrap(await catalog.details('nobody'))).toBeNull();
});

// US-C28
it('gives the page of the checks of the bots asked for', async () => {
    const at = new Date('2026-11-25T10:00:00Z');
    read.botChecks = [
        { uuid: 'c1', botUuid: 'a', status: true, createdAt: at },
        { uuid: 'c2', botUuid: 'b', status: false, createdAt: at },
    ];
    expect(unwrap(await catalog.checks(['b'], page)).items.map(c => c.uuid)).toEqual(['c2']);
});

// US-C1
it('gives an error, and does not throw, whenever the backend fails', async () => {
    read.failure = 'network down';
    const failed = { ok: false, error: 'network down' };
    expect(await catalog.list([], '', page)).toEqual(failed);
    expect(await catalog.counts()).toEqual(failed);
    expect(await catalog.bot('a')).toEqual(failed);
    expect(await catalog.details('a')).toEqual(failed);
    expect(await catalog.checks(['a'], page)).toEqual(failed);
});
