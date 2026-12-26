import { beforeEach, expect, it } from 'vitest';
import { Appearance } from './appearance';
import { FakeStorage } from './fakes';

let storage: FakeStorage;
let appearance: Appearance;

beforeEach(() => {
    storage = new FakeStorage();
    appearance = new Appearance(storage);
});

// US-A17, US-A16
it('has no theme until the visitor chooses one, and then the one chosen last, when they come back too', () => {
    expect(appearance.theme()).toBeNull();
    appearance.chooseTheme('dark');
    expect(new Appearance(storage).theme()).toBe('dark');
    appearance.chooseTheme('light');
    expect(new Appearance(storage).theme()).toBe('light');
});

// US-B58, US-D26
it('has the columns the visitor hid, of each table apart, when they come back too', () => {
    expect(appearance.hiddenColumns('servers')).toEqual([]);
    appearance.hideColumns('servers', ['country', 'uptime90']);
    appearance.hideColumns('relays', ['url']);
    expect(new Appearance(storage).hiddenColumns('servers')).toEqual(['country', 'uptime90']);
    expect(new Appearance(storage).hiddenColumns('relays')).toEqual(['url']);
});

// US-B58
it('has every column again once none is hidden', () => {
    appearance.hideColumns('servers', ['country']);
    appearance.hideColumns('servers', []);
    expect(new Appearance(storage).hiddenColumns('servers')).toEqual([]);
});

// US-A17, US-B58: the browser's storage can hold anything
it('has none of what the browser kept that is no theme and no columns', () => {
    for (const kept of ['blue', 42, {}, ['dark']]) {
        storage.theme = kept;
        expect(appearance.theme(), JSON.stringify(kept)).toBeNull();
    }
    for (const kept of ['country', 42, {}, [1, 2]]) {
        storage.hidden.set('servers', kept);
        expect(appearance.hiddenColumns('servers'), JSON.stringify(kept)).toEqual([]);
    }
});

// US-A17, US-B58
it('has none, and does not throw, when the browser does not let them be read or kept', () => {
    storage.loadFailure = 'blocked';
    storage.saveFailure = 'blocked';
    expect(() => appearance.chooseTheme('dark')).not.toThrow();
    expect(() => appearance.hideColumns('servers', ['country'])).not.toThrow();
    expect(appearance.theme()).toBeNull();
    expect(appearance.hiddenColumns('servers')).toEqual([]);
});
