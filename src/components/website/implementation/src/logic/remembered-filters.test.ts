import { beforeEach, describe, expect, it } from 'vitest';
import type { Filters, VisitorCondition } from '../ports';
import { FakeStorage } from './fakes';
import { RememberedFilters } from './remembered-filters';

let storage: FakeStorage;
let filters: RememberedFilters;

beforeEach(() => {
    storage = new FakeStorage();
    filters = new RememberedFilters(storage);
});

const is = (field: string, asked: string, ...values: string[]): VisitorCondition => ({ field, asked, values });
const online: Filters = { groups: [[is('status', 'is', 'online')]], text: '' };

// US-B23, US-D10b
it('gives null for a list never filtered in this browser', () => {
    expect(filters.recall('servers')).toBeNull();
    expect(filters.recall('relays')).toBeNull();
});

// US-B23
it('gives the filters a list was last left with, when the visitor comes back', () => {
    const left: Filters = { groups: [[is('type', 'is', 'smp'), is('uptime7', 'nodata')], [is('host', 'contains', 'a,b')]], text: '' };
    filters.remember('servers', online);
    filters.remember('servers', left);
    expect(new RememberedFilters(storage).recall('servers')).toEqual(left);
});

// US-C10
it('keeps the filters of each list apart, and the search of the bots', () => {
    const [bots, relays]: Filters[] = [{ groups: [], text: 'weather' }, { groups: [[is('name', 'contains', 'relay')]], text: '' }];
    filters.remember('servers', online);
    filters.remember('bots', bots);
    filters.remember('relays', relays);
    expect(['servers', 'bots', 'relays'].map(list => filters.recall(list as 'servers'))).toEqual([online, bots, relays]);
});

// US-E9
it('gives no condition when the visitor cleared them all, not the first visit\'s', () => {
    filters.remember('servers', { groups: [], text: '' });
    expect(filters.recall('servers')).toEqual({ groups: [], text: '' });
});

describe('what a visit from before the conditions kept', () => {
    // US-B23
    it('of the servers is one group of the same conditions', () => {
        storage.filters.set('servers', {
            protocol: 'smp', status: true, infoPageAvailable: false, host: 'example', identity: '64jc',
            countries: { inclusive: false, values: ['TOR', 'I2P'] }, labels: { inclusive: true, values: ['added'] },
            uptime7: 0.9, uptime30: 0.29, uptime90: 1,
        });
        const kept = filters.recall('servers');
        expect(kept?.text).toBe('');
        expect(kept?.groups).toHaveLength(1);
        expect(kept?.groups[0]).toHaveLength(10);
        expect(kept?.groups[0]).toEqual(expect.arrayContaining([
            is('type', 'is', 'smp'), is('status', 'is', 'online'), is('info', 'is', 'no'), is('host', 'contains', 'example'),
            is('identity', 'contains', '64jc'), is('location', 'not', 'tor', 'i2p'), is('label', 'is', 'added'),
            is('uptime7', 'min', '90'), is('uptime30', 'min', '29'), is('uptime90', 'min', '100'),
        ]));
    });

    // US-C10
    it('of the bots has the search too', () => {
        storage.filters.set('bots', { status: false, text: 'weather' });
        expect(filters.recall('bots')).toEqual({ groups: [[is('status', 'is', 'offline')]], text: 'weather' });
        storage.filters.set('bots', { text: 'weather' });
        expect(filters.recall('bots')).toEqual({ groups: [], text: 'weather' });
    });

    // US-D10b
    it('of the relays is one group of the same conditions', () => {
        storage.filters.set('relays', { url: 'example', name: 'relay', uptime30: 0.8 });
        const kept = filters.recall('relays');
        expect(kept?.groups).toHaveLength(1);
        expect(kept?.groups[0]).toHaveLength(3);
        expect(kept?.groups[0]).toEqual(expect.arrayContaining([is('address', 'contains', 'example'), is('name', 'contains', 'relay'), is('uptime30', 'min', '80')]));
    });

    // US-B23
    it('is as though the list was never filtered when it set nothing', () => {
        storage.filters.set('servers', {});
        expect(filters.recall('servers')).toBeNull();
    });
});

// US-B23, US-C10: the browser's storage can hold anything
it('gives null for what the browser kept that is not a set of filters', () => {
    for (const kept of ['text', 42, true, [], [1, 2], { groups: 'all' }, { groups: [[42]] }, { groups: [[{ field: 'status' }]] }, { other: 1 }]) {
        storage.filters.set('bots', kept);
        expect(filters.recall('bots'), JSON.stringify(kept)).toBeNull();
    }
});

// US-B23
it('gives null, and does not throw, when the browser does not let them be read', () => {
    filters.remember('servers', online);
    storage.loadFailure = 'blocked';
    expect(filters.recall('servers')).toBeNull();
});

// US-B23
it('does not throw when the browser does not keep them', () => {
    storage.saveFailure = 'quota';
    expect(() => filters.remember('servers', online)).not.toThrow();
});
