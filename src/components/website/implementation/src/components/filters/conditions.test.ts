import { describe, expect, it, vi } from 'vitest';
import { ASKED, askedText, botFields, condition, isWhole, relayFields, serverFields, valueText, type Condition, type Field } from './conditions';

// The names of the locations come from a module that also changes the page's address, by a router made for the browser.
vi.mock('@mateothegreat/svelte5-router', () => ({ replace: () => {} }));

const fields = serverFields(['FR', 'TOR', 'DE', 'I2P', 'YGGDRASIL', '']);
const of = (all: Field[], id: string) => all.find(field => field.id === id)!;
const read = (c: Condition) => `${of(fields, c.field).name} ${askedText(of(fields, c.field), c)} ${valueText(of(fields, c.field), c)}`.trim();

// US-B10, US-C7, US-D6
it('has the fields of each list', () => {
    const names = (all: Field[]) => all.map(({ name }) => name);
    const common = ['Uptime 7d', 'Uptime 30d', 'Uptime 90d', 'Last check', 'Added'];
    expect(names(fields)).toEqual(['Status', 'Type', 'Location', 'Host', 'Identity', 'Info page', 'Complaints address', 'Label', ...common]);
    expect(names(botFields)).toEqual(['Status', ...common]);
    expect(names(relayFields)).toEqual(['Status', 'Name', 'Address', ...common]);
    expect(of(relayFields, 'status').options?.map(({ label }) => label)).toEqual(['Online', 'Offline']);
    for (const id of ['info', 'complaints']) expect(of(fields, id).options?.map(({ label }) => label)).toEqual(['Yes', 'No']);
    expect(of(botFields, 'status').options?.map(({ label }) => label)).toEqual(['Online', 'Offline', 'Unknown']);
});

// US-B16, US-B10
it('lists the locations of the servers, the networks first, then the countries by name', () => {
    expect(of(fields, 'location').options?.map(({ mark, label }) => `${mark} ${label}`)).toEqual(['🧅 Tor', '🌿 Yggdrasil', '🧄 I2P', '🇫🇷 France', '🇩🇪 Germany']);
});

// US-E4
it('has what can be asked of each kind of field', () => {
    const names = (kind: keyof typeof ASKED) => ASKED[kind].map(({ name }) => name);
    expect(names('one-of')).toEqual(['is', 'is not']);
    expect(names('yes-no')).toEqual(['is']);
    for (const id of ['info', 'complaints']) expect(of(fields, id).kind).toBe('yes-no');
    expect(names('text')).toEqual(['contains', "doesn't contain"]);
    expect(names('percent')).toEqual(['at least', 'below', 'has no data']);
    expect(names('time')).toEqual(['in the last', 'more than']);
});

describe('a condition', () => {
    // US-E1
    it('reads as a sentence', () => {
        expect(read(condition('status', 'is', 'online'))).toBe('Status is Online');
        expect(read(condition('location', 'is', 'de', 'fr'))).toBe('Location is any of 🇩🇪 Germany, 🇫🇷 France');
        expect(read(condition('location', 'not', 'tor', 'yggdrasil', 'i2p'))).toBe('Location is not any of 🧅 Tor +2');
        expect(read(condition('uptime30', 'min', '90'))).toBe('Uptime 30d at least 90%');
        expect(read(condition('uptime7', 'nodata'))).toBe('Uptime 7d has no data');
        expect(read(condition('added', 'last', '7'))).toBe('Added in the last 7 days');
        expect(read(condition('checked', 'older', '1'))).toBe('Last check more than 1 day ago');
        expect(read(condition('info', 'is', 'no'))).toBe('Info page is No');
        expect(read(condition('complaints', 'is', 'yes'))).toBe('Complaints address is Yes');
        expect(read(condition('host', 'lacks', 'example'))).toBe("Host doesn't contain example");
    });

    // US-B22
    it('names a location no server is in', () => {
        expect(read(condition('location', 'is', 'jp'))).toBe('Location is 🇯🇵 Japan');
    });

    // US-E4, US-E5
    it('can be applied once it has a value of its kind', () => {
        const whole = (c: Condition) => isWhole(of(fields, c.field), c);
        const yes = [condition('status', 'is', 'online'), condition('complaints', 'is', 'no'), condition('host', 'contains', 'a'), condition('uptime7', 'min', '0'), condition('uptime7', 'min', '100'), condition('uptime7', 'nodata'), condition('added', 'last', '1')];
        const no = [
            condition('status', 'is'), condition('complaints', 'is'), condition('host', 'contains', ' '), condition('uptime7', 'min', ''), condition('uptime7', 'min', '101'), condition('uptime7', 'min', '-1'),
            condition('added', 'last', '0'), condition('added', 'last', '1.5'), condition('added', 'last', ''),
        ];
        for (const c of yes) expect(whole(c), JSON.stringify(c)).toBe(true);
        for (const c of no) expect(whole(c), JSON.stringify(c)).toBe(false);
    });
});
