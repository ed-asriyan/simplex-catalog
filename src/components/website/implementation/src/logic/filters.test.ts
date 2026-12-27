import { describe, expect, it } from 'vitest';
import type { ListName, VisitorCondition, VisitorGroups } from '../ports';
import { firstVisit, fromAddress, toAddress, withConditions } from './filters';

const is = (field: string, asked: string, ...values: string[]): VisitorCondition => ({ field, asked, values });
const read = (list: ListName, filter: string) => fromAddress(list, { filter });

// US-B23, US-C10, US-D10b
it('has Status is Online alone on a first visit', () => {
    expect(firstVisit()).toEqual([[is('status', 'is', 'online')]]);
});

describe('the address', () => {
    // US-B22
    it('holds the conditions of a group by ; and the groups by |', () => {
        const groups = [[is('status', 'is', 'online'), is('location', 'not', 'tor', 'i2p')], [is('label', 'is', 'added')]];
        const text = 'status:is:online;location:not:tor,i2p|label:is:added';
        expect(toAddress(groups)).toBe(text);
        expect(read('servers', text)).toEqual({ groups, old: false });
    });

    // US-E9
    it('says none for no condition', () => {
        expect(toAddress([])).toBe('none');
        expect(read('servers', 'none')).toEqual({ groups: [], old: false });
    });

    // US-B21
    it('has no value of has no data', () => {
        const groups = [[is('uptime7', 'nodata')]];
        expect(toAddress(groups)).toBe('uptime7:nodata');
        expect(read('bots', 'uptime7:nodata')?.groups).toEqual(groups);
    });

    // US-B22, US-B15, US-B66
    it('holds which of a yes or no it is', () => {
        for (const field of ['info', 'complaints']) {
            for (const value of ['yes', 'no']) {
                expect(toAddress([[is(field, 'is', value)]])).toBe(`${field}:is:${value}`);
                expect(read('servers', `${field}:is:${value}`)?.groups).toEqual([[is(field, 'is', value)]]);
            }
        }
    });

    // US-B22
    it('gives back a text whatever its characters are', () => {
        for (const text of ['a,b', 'a:b', 'a;b|c', '100%', '%2C', 'a b+c', 'a&b=c#d', 'Привет', '[::1]']) {
            const groups: VisitorGroups = [[is('host', 'contains', text), is('type', 'is', 'smp')]];
            expect(read('servers', toAddress(groups))?.groups, text).toEqual(groups);
        }
    });

    // US-C9, US-D10
    it('is read with the fields of each list', () => {
        expect(read('bots', 'status:is:offline')?.groups).toEqual([[is('status', 'is', 'offline')]]);
        expect(read('relays', 'name:contains:relay;address:lacks:x')?.groups).toEqual([[is('name', 'contains', 'relay'), is('address', 'lacks', 'x')]]);
        expect(read('relays', 'checked:older:2;added:last:7')?.groups).toEqual([[is('checked', 'older', '2'), is('added', 'last', '7')]]);
    });

    // US-B23
    it('says nothing when it has no filter', () => {
        expect(fromAddress('servers', {})).toBeNull();
        expect(fromAddress('servers', { sortField: 'host', pageNumber: '2', q: 'echo' })).toBeNull();
        expect(fromAddress('servers', { filter: '' })).toBeNull();
    });
});

// US-B22: an address can be cut or typed by hand, and the database refuses a condition it does not know
describe('what the address says that is no condition of the list', () => {
    const left = 'status:is:online';
    it.each([
        ['a field no list has', 'servers', 'nonsense:is:1'],
        ['a field of another list', 'bots', 'host:contains:a'],
        ['a question of another kind of field', 'servers', 'status:min:90'],
        ['no question', 'servers', 'type'],
        ['a yes or no asked what it is not', 'servers', 'info:not:yes'],
        ['a complaints address asked what it is not', 'servers', 'complaints:not:no'],
        ['neither yes nor no', 'servers', 'complaints:is:maybe'],
        ['a complaints address of bots', 'bots', 'complaints:is:yes'],
        ['no value', 'servers', 'type:is:'],
        ['a value the field has not', 'servers', 'type:is:ftp'],
        ['a status relays have not', 'relays', 'status:not:unknown'],
        ['a percent past 100', 'servers', 'uptime7:min:101'],
        ['a percent that is no number', 'servers', 'uptime7:below:many'],
        ['no whole number of days', 'servers', 'checked:last:1.5'],
        ['no day', 'servers', 'added:older:0'],
        ['a value cut in the middle of a character', 'servers', 'host:contains:%E0%A4'],
    ] as [string, ListName, string][])('is left out: %s', (_, list, text) => {
        expect(read(list, `${text};${left}`)?.groups).toEqual([[is('status', 'is', 'online')]]);
        expect(read(list, `${text}|${left}`)?.groups).toEqual([[is('status', 'is', 'online')]]);
        expect(read(list, text)).toBeNull();
    });

    it('is left out of the values a condition has beside it', () => {
        expect(read('servers', 'type:is:ftp,xftp')?.groups).toEqual([[is('type', 'is', 'xftp')]]);
    });

    // US-B17: a location no server is in now is one all the same
    it('is not a location the catalog has no server in', () => {
        expect(read('servers', 'location:not:va')?.groups).toEqual([[is('location', 'not', 'va')]]);
    });
});

describe('an address of before the conditions', () => {
    // US-B22c
    it('of the servers is one group of the conditions it says', () => {
        const said = fromAddress('servers', { filterProtocol: 'smp', filterStatus: 'true', filterCountriesList: 'DE', filterCountriesInclusive: 'true' });
        expect(said?.old).toBe(true);
        expect(said?.groups).toHaveLength(1);
        expect(said?.groups[0]).toHaveLength(3);
        expect(said?.groups[0]).toEqual(expect.arrayContaining([is('type', 'is', 'smp'), is('status', 'is', 'online'), is('location', 'is', 'de')]));
    });

    // US-B22c
    it('of the servers has each of its filters', () => {
        const groups = fromAddress('servers', {
            filterInfoPage: 'false', filterHost: 'example', filterIdentity: '64jc', filterLabelsList: 'added,ignored', filterLabelsInclusive: 'false',
            filterCountriesList: 'TOR,I2P', filterCountriesInclusive: 'false', filterUptime7: '0.9', filterUptime30: '0.29', filterUptime90: '1',
        })?.groups;
        expect(groups).toHaveLength(1);
        expect(groups![0]).toHaveLength(8);
        expect(groups![0]).toEqual(expect.arrayContaining([
            is('info', 'is', 'no'), is('host', 'contains', 'example'), is('identity', 'contains', '64jc'), is('label', 'not', 'added', 'ignored'),
            is('location', 'not', 'tor', 'i2p'), is('uptime7', 'min', '90'), is('uptime30', 'min', '29'), is('uptime90', 'min', '100'),
        ]));
    });

    // US-C9, US-D10
    it('of the bots and the relays has their filters, the uptime in percents', () => {
        expect(fromAddress('bots', { filterStatus: 'false', q: 'echo' })).toEqual({ groups: [[is('status', 'is', 'offline')]], old: true });
        const relays = fromAddress('relays', { filterStatus: 'true', filterUrl: 'example', filterName: 'relay', filterUptime30: '29.000000000000004' })?.groups;
        expect(relays).toHaveLength(1);
        expect(relays![0]).toHaveLength(4);
        expect(relays![0]).toEqual(expect.arrayContaining([
            is('status', 'is', 'online'), is('address', 'contains', 'example'), is('name', 'contains', 'relay'), is('uptime30', 'min', '29'),
        ]));
    });

    // US-C9
    it('has no condition when its status is any', () => {
        expect(fromAddress('bots', { filterStatus: 'any' })).toEqual({ groups: [], old: true });
    });

    // US-B22
    it('gives way to the conditions beside it', () => {
        expect(fromAddress('servers', { filter: 'type:is:smp', filterStatus: 'true' })).toEqual({ groups: [[is('type', 'is', 'smp')]], old: false });
    });
});

describe('the conditions a count or the map puts', () => {
    const online = is('status', 'is', 'online');
    // US-B24, US-B26
    it('are in every group in place of those on their fields, and the others stay', () => {
        const groups = [[is('status', 'is', 'offline'), is('type', 'is', 'smp')], [is('host', 'contains', 'a')]];
        const put = withConditions(groups, online);
        expect(put).toHaveLength(2);
        expect(put.map(group => group.length)).toEqual([2, 2]);
        expect(put[0]).toEqual(expect.arrayContaining([online, is('type', 'is', 'smp')]));
        expect(put[1]).toEqual(expect.arrayContaining([online, is('host', 'contains', 'a')]));
    });

    // US-B4, US-B25
    it('are each put, and replace two on one field', () => {
        const tor = is('location', 'is', 'tor');
        const put = withConditions([[is('location', 'not', 'de'), is('location', 'not', 'fr'), is('type', 'is', 'smp')]], online, tor);
        expect(put[0]).toHaveLength(3);
        expect(put[0]).toEqual(expect.arrayContaining([online, tor, is('type', 'is', 'smp')]));
    });

    // US-B24
    it('are a group of their own when there was no condition', () => {
        expect(withConditions([], online)).toEqual([[online]]);
    });

    // US-B24
    it('leave the groups given as they were', () => {
        const groups = [[is('status', 'is', 'offline')]];
        withConditions(groups, online);
        expect(groups).toEqual([[is('status', 'is', 'offline')]]);
    });
});
