import { beforeEach, describe, expect, it } from 'vitest';
import type { ListName, VisitorCondition, VisitorGroups } from '../ports';
import { FakeStorage } from './fakes';
import { SavedFilters } from './saved-filters';

const TAKEN = { ok: false, error: 'A filter with this name already exists' };

let storage: FakeStorage;
let filters: SavedFilters;

beforeEach(() => {
    storage = new FakeStorage();
    filters = new SavedFilters(storage);
});

const is = (field: string, asked: string, ...values: string[]): VisitorCondition => ({ field, asked, values });
const host = (text: string): VisitorGroups => [[is('host', 'contains', text)]];
const names = (list: ListName = 'servers', of = filters) => of.saved(list).map(filter => filter.name);
/** What the next visit has. */
const again = () => new SavedFilters(storage);

const three = () => {
    for (const name of ['One', 'Two', 'Three']) filters.save('servers', name, host(name));
};

describe('the website\'s own', () => {
    const common = [is('status', 'is', 'online'), is('uptime90', 'min', '90'), is('added', 'older', '90')];

    // US-E23, US-E24, US-E24b
    it('are Reliable clearnet and Reliable Tor, for the servers', () => {
        const [clearnet, tor] = filters.presets('servers');
        expect(filters.presets('servers').map(filter => filter.name)).toEqual(['Reliable clearnet', 'Reliable Tor']);
        expect(filters.matches(clearnet.groups, [[...common, is('location', 'not', 'tor', 'yggdrasil', 'i2p')]])).toBe(true);
        expect(filters.matches(tor.groups, [[...common, is('location', 'is', 'tor')]])).toBe(true);
    });

    // US-E23
    it('are none for the bots and the relays, and are not among the saved', () => {
        expect(filters.presets('bots')).toEqual([]);
        expect(filters.presets('relays')).toEqual([]);
        expect(filters.saved('servers')).toEqual([]);
    });

    // US-E23
    it('are not changed by what is done to what was given', () => {
        filters.presets('servers')[0].groups.length = 0;
        expect(filters.presets('servers')[0].groups).not.toEqual([]);
    });
});

describe('a match', () => {
    const one: VisitorGroups = [[is('status', 'is', 'online'), is('location', 'is', 'de', 'fr')], [is('type', 'is', 'smp')]];

    // US-E14
    it('is of the same conditions whatever the order of the groups, their conditions and their values', () => {
        expect(filters.matches(one, [[is('type', 'is', 'smp')], [is('location', 'is', 'fr', 'de'), is('status', 'is', 'online')]])).toBe(true);
    });

    // US-E14
    it('is not of conditions that differ in a value, a question, a group or a condition', () => {
        for (const other of [
            [[is('status', 'is', 'online'), is('location', 'is', 'de')], [is('type', 'is', 'smp')]],
            [[is('status', 'not', 'online'), is('location', 'is', 'de', 'fr')], [is('type', 'is', 'smp')]],
            [[is('status', 'is', 'online'), is('location', 'is', 'de', 'fr'), is('type', 'is', 'smp')]],
            [[is('type', 'is', 'smp')]],
            [],
        ]) expect(filters.matches(one, other), JSON.stringify(other)).toBe(false);
    });
});

describe('saving', () => {
    // US-E13
    it('keeps the name and the conditions, the last of its list, for the next visit', () => {
        expect(filters.save('servers', 'One', host('a')).ok).toBe(true);
        filters.save('servers', 'Alpha', [[is('type', 'is', 'smp')], [is('type', 'is', 'xftp')]]);
        expect(again().saved('servers')).toEqual([
            { name: 'One', groups: host('a') },
            { name: 'Alpha', groups: [[is('type', 'is', 'smp')], [is('type', 'is', 'xftp')]] },
        ]);
    });

    // US-E13
    it('keeps the name without the spaces around it', () => {
        filters.save('servers', '  Reliable in Germany ', host('a'));
        expect(names()).toEqual(['Reliable in Germany']);
    });

    // US-E14
    it('keeps the filters of each list apart', () => {
        filters.save('relays', 'One', [[is('name', 'contains', 'a')]]);
        expect(names('servers')).toEqual([]);
        expect(names('bots')).toEqual([]);
        expect(names('relays')).toEqual(['One']);
        expect(filters.save('servers', 'One', host('a')).ok).toBe(true);
    });

    // US-E13b
    it('refuses a name a quick filter of the list has, in any case, and saves nothing', () => {
        filters.save('servers', 'Dead', host('a'));
        for (const name of ['Dead', 'dEAD', ' dead ', 'reliable tor', 'Reliable clearnet']) {
            expect(filters.save('servers', name, host('b')), name).toEqual(TAKEN);
        }
        expect(filters.saved('servers')).toEqual([{ name: 'Dead', groups: host('a') }]);
        // The website's own are the servers' alone.
        expect(filters.save('bots', 'Reliable Tor', [[is('status', 'is', 'online')]]).ok).toBe(true);
    });

    // US-E15
    it('gives out nothing that changes what is saved', () => {
        const groups = host('a');
        filters.save('servers', 'One', groups);
        groups[0][0].values[0] = 'changed';
        filters.saved('servers')[0].groups[0][0].values[0] = 'changed';
        expect(filters.saved('servers')[0].groups).toEqual(host('a'));
    });
});

describe('a saved filter', () => {
    // US-E19
    it('takes other conditions in its place', () => {
        three();
        filters.replace('servers', 'Two', host('other'));
        expect(again().saved('servers').map(f => f.groups)).toEqual([host('One'), host('other'), host('Three')]);
    });

    // US-E26, US-E27
    it('changes places with the one before it or after it, and nothing at an end', () => {
        three();
        filters.move('servers', 'Three', -1);
        expect(names()).toEqual(['One', 'Three', 'Two']);
        filters.move('servers', 'One', 1);
        expect(names('servers', again())).toEqual(['Three', 'One', 'Two']);
        filters.move('servers', 'Three', -1);
        filters.move('servers', 'Two', 1);
        expect(names()).toEqual(['Three', 'One', 'Two']);
    });

    // US-E17
    it('is renamed in its place, the name without the spaces around it, also to its own in another case', () => {
        three();
        expect(filters.rename('servers', 'Two', '  Germany ').ok).toBe(true);
        expect(names('servers', again())).toEqual(['One', 'Germany', 'Three']);
        expect(filters.rename('servers', 'Germany', 'GERMANY').ok).toBe(true);
        expect(names()).toEqual(['One', 'GERMANY', 'Three']);
    });

    // US-E17b
    it('is not renamed to a name another quick filter of the list has, in any case', () => {
        three();
        for (const to of ['one', 'THREE', 'reliable tor']) expect(filters.rename('servers', 'Two', to), to).toEqual(TAKEN);
        expect(names()).toEqual(['One', 'Two', 'Three']);
    });

    // US-E21
    it('is forgotten', () => {
        three();
        filters.remove('servers', 'Two');
        expect(names('servers', again())).toEqual(['One', 'Three']);
    });
});

describe('a browser that does not do as asked', () => {
    // US-E14
    it('has no saved filter when they cannot be read, or what it kept is none', () => {
        storage.loadFailure = 'blocked';
        expect(filters.saved('servers')).toEqual([]);
        storage.loadFailure = null;
        for (const kept of ['text', 5, {}, [null], [{ name: 5, groups: [] }], [{ name: 'x', groups: 'y' }]]) {
            storage.savedFilters.set('servers', kept);
            expect(again().saved('servers'), JSON.stringify(kept)).toEqual([]);
        }
    });

    // US-E13
    it('still has the filter on the page, and does not throw, when the browser does not keep it', () => {
        storage.saveFailure = 'quota';
        expect(() => filters.save('servers', 'One', host('a'))).not.toThrow();
        expect(names()).toEqual(['One']);
    });
});
