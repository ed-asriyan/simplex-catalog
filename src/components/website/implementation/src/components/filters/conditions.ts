// The conditions of the lists' filters, as a person reads and builds them (epic E): the fields a condition can be
// on, what can be asked of each kind of field, and the words of a condition. A new field of a list is one more
// `Field` in its list's fields.

import { countryCodeToName, getFlagEmoji, NETWORKS } from '@/utils';

export type Kind = 'one-of' | 'text' | 'percent' | 'time';

export interface Option {
    value: string;
    label: string;
    mark?: string;
}

export interface Field {
    /** Its name in the page's address. */
    id: string;
    name: string;
    group: 'About' | 'Mine' | 'Availability' | 'Dates';
    kind: Kind;
    /** What a `one-of` can be. */
    options?: Option[];
    /** What the field for its value reads while it is empty. */
    hint?: string;
}

export interface Condition {
    field: string;
    asked: string;
    values: string[];
}

/** What a list is narrowed by: it finds what meets every condition of at least one group; with no group, everything. */
export type Groups = Condition[][];

/** What can be asked of a field of each kind, the first chosen when the field is. */
export const ASKED: Record<Kind, { id: string; name: string }[]> = {
    'one-of': [{ id: 'is', name: 'is' }, { id: 'not', name: 'is not' }],
    text: [{ id: 'contains', name: 'contains' }, { id: 'lacks', name: "doesn't contain" }],
    percent: [{ id: 'min', name: 'at least' }, { id: 'below', name: 'below' }, { id: 'nodata', name: 'has no data' }],
    time: [{ id: 'last', name: 'in the last' }, { id: 'older', name: 'more than' }],
};

const options = (...labels: string[]): Option[] => labels.map(label => ({ value: label.toLowerCase(), label }));

const uptime = (days: number): Field => ({ id: `uptime${days}`, name: `Uptime ${days}d`, group: 'Availability', kind: 'percent', hint: '90' });
const COMMON: Field[] = [
    uptime(7), uptime(30), uptime(90),
    { id: 'checked', name: 'Last check', group: 'Dates', kind: 'time', hint: '2' },
    { id: 'added', name: 'Added', group: 'Dates', kind: 'time', hint: '7' },
];

/** The networks first, in their order, then the countries by name. */
const locations = (codes: string[]): Option[] => {
    const networks = Object.keys(NETWORKS);
    const rank = (code: string) => networks.includes(code) ? networks.indexOf(code) : networks.length;
    return codes.filter(Boolean)
        .sort((a, b) => rank(a) - rank(b) || countryCodeToName(a).localeCompare(countryCodeToName(b)))
        .map(code => ({ value: code.toLowerCase(), label: countryCodeToName(code), mark: getFlagEmoji(code) }));
};

/** The fields of the servers (US-B10), with the locations the catalog's servers are in. */
export const serverFields = (countries: string[]): Field[] => [
    { id: 'status', name: 'Status', group: 'About', kind: 'one-of', options: options('Online', 'Offline', 'Unknown') },
    { id: 'type', name: 'Type', group: 'About', kind: 'one-of', options: options('SMP', 'XFTP') },
    { id: 'location', name: 'Location', group: 'About', kind: 'one-of', options: locations(countries) },
    { id: 'host', name: 'Host', group: 'About', kind: 'text', hint: 'smp.example.com' },
    { id: 'identity', name: 'Identity', group: 'About', kind: 'text', hint: '64jc_Sfg93KT…' },
    { id: 'info', name: 'Info page', group: 'About', kind: 'one-of', options: options('Yes', 'No') },
    { id: 'label', name: 'Label', group: 'Mine', kind: 'one-of', options: options('Added', 'Ignored', 'None') },
    ...COMMON,
];

/** The fields of the bots (US-C7). */
export const botFields: Field[] = [
    { id: 'status', name: 'Status', group: 'About', kind: 'one-of', options: options('Online', 'Offline', 'Unknown') },
    ...COMMON,
];

/** The fields of the relays (US-D6). */
export const relayFields: Field[] = [
    { id: 'status', name: 'Status', group: 'About', kind: 'one-of', options: options('Online', 'Offline') },
    { id: 'name', name: 'Name', group: 'About', kind: 'text', hint: 'Relay One' },
    { id: 'address', name: 'Address', group: 'About', kind: 'text', hint: 'smp.example.com' },
    ...COMMON,
];

export const condition = (field: string, asked: string, ...values: string[]): Condition => ({ field, asked, values });

/** Whether the condition has all it needs to be applied. */
export function isWhole(field: Field, { asked, values }: Condition): boolean {
    if (asked === 'nodata') return true;
    if (field.kind === 'one-of') return values.length > 0;
    const value = (values[0] ?? '').trim();
    if (field.kind === 'text') return value !== '';
    if (value === '' || !Number.isFinite(+value)) return false;
    return field.kind === 'time' ? Number.isInteger(+value) && +value >= 1 : +value >= 0 && +value <= 100;
}

/** What is asked, as the condition reads it: `is not any of` when it is of several values. */
export function askedText(field: Field, { asked, values }: Condition): string {
    const name = ASKED[field.kind].find(({ id }) => id === asked)?.name ?? asked;
    return field.kind === 'one-of' && values.length > 1 ? `${name} any of` : name;
}

/** Its value, as the condition reads it: `90%`, `2 days ago`, `🧅 Tor +2`. */
export function valueText(field: Field, { asked, values }: Condition): string {
    if (asked === 'nodata') return '';
    if (field.kind === 'percent') return `${values[0]}%`;
    if (field.kind === 'time') return `${values[0]} ${values[0] === '1' ? 'day' : 'days'}${asked === 'older' ? ' ago' : ''}`;
    if (field.kind === 'text') return values[0];
    const words = values.map(value => {
        const option = field.options?.find(option => option.value === value);
        if (option) return option.mark ? `${option.mark} ${option.label}` : option.label;
        // A location of the address that no server is in any more, or whose servers are not read yet.
        return field.id === 'location' ? `${getFlagEmoji(value.toUpperCase())} ${countryCodeToName(value.toUpperCase())}` : value;
    });
    return words.length > 2 ? `${words[0]} +${words.length - 1}` : words.join(', ');
}
