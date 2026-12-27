// A list's conditions as its page's address says them (epic E): the fields each list has there, what can be asked of
// them, and what the catalog is asked for by them; and what the counts put in them. A condition the visitor's address
// or browser holds can be anything, so what is no condition of the list is left out here.

import type { Groups, ListName, VisitorCondition, VisitorGroups } from '../ports';

export type Kind = 'one-of' | 'yes-no' | 'text' | 'percent' | 'time';

const ASKED: Record<Kind, string[]> = {
    'one-of': ['is', 'not'],
    'yes-no': ['is'],
    text: ['contains', 'lacks'],
    percent: ['min', 'below', 'nodata'],
    time: ['last', 'older'],
};

interface Known {
    kind: Kind;
    /** What a `one-of` or a `yes-no` can be; without it, anything. */
    values?: string[];
}

const COMMON: Record<string, Known> = {
    status: { kind: 'one-of', values: ['online', 'offline', 'unknown'] },
    uptime7: { kind: 'percent' },
    uptime30: { kind: 'percent' },
    uptime90: { kind: 'percent' },
    checked: { kind: 'time' },
    added: { kind: 'time' },
};

const KNOWN: Record<ListName, Record<string, Known>> = {
    servers: {
        ...COMMON,
        type: { kind: 'one-of', values: ['smp', 'xftp'] },
        location: { kind: 'one-of' },
        host: { kind: 'text' },
        identity: { kind: 'text' },
        info: { kind: 'yes-no', values: ['yes', 'no'] },
        complaints: { kind: 'yes-no', values: ['yes', 'no'] },
        label: { kind: 'one-of', values: ['added', 'ignored', 'none'] },
    },
    bots: COMMON,
    relays: {
        ...COMMON,
        status: { kind: 'one-of', values: ['online', 'offline'] },
        name: { kind: 'text' },
        address: { kind: 'text' },
    },
};

/** Whether what is typed for a field of that kind is a value of it: a text, a percent from 0 to 100, a whole number of days from 1. */
export function fits(kind: Kind, value: string): boolean {
    if (value.trim() === '') return false;
    if (kind === 'percent') return +value >= 0 && +value <= 100;
    if (kind === 'time') return Number.isInteger(+value) && +value >= 1;
    return true;
}

/** The condition with the values that are of its field; `null` when it is no condition of the list. */
function known(list: ListName, { field, asked, values }: VisitorCondition): VisitorCondition | null {
    const is = Object.hasOwn(KNOWN[list], field) ? KNOWN[list][field] : null;
    if (!is || !ASKED[is.kind].includes(asked)) return null;
    if (asked === 'nodata') return { field, asked, values: [] };
    const fitting = values.filter(value => fits(is.kind, value) && (is.values?.includes(value) ?? true));
    if (fitting.length === 0) return null;
    return { field, asked, values: is.kind === 'one-of' ? fitting : fitting.slice(0, 1) };
}

/** The groups without what is no condition of the list, and without a group that has nothing else. */
export const knownOnly = (list: ListName, groups: VisitorGroups): VisitorGroups => groups
    .map(group => group.map(condition => known(list, condition)).filter(condition => condition !== null))
    .filter(group => group.length > 0);

/** The conditions of a first visit (US-B23, US-C10, US-D10b). */
export function firstVisit(): VisitorGroups {
    return [[{ field: 'status', asked: 'is', values: ['online'] }]];
}

const NONE = 'none';

/** The conditions as `filter` holds them in the address; `none` for no condition. */
export function toAddress(groups: VisitorGroups): string {
    if (groups.length === 0) return NONE;
    return groups.map(group => group
        .map(({ field, asked, values }) => [field, asked, ...(values.length > 0 ? [values.map(encodeURIComponent).join(',')] : [])].join(':'))
        .join(';')).join('|');
}

/** The value as it was before the address held it; empty when it was cut in the middle of a character. */
const decode = (value: string): string => {
    try {
        return decodeURIComponent(value);
    } catch {
        return '';
    }
};

const parse = (text: string): VisitorGroups => text.split('|').map(group => group.split(';').map(part => {
    const [field, asked = '', values = ''] = part.split(':');
    return { field, asked, values: values.split(',').map(decode) };
}));

/**
 * The conditions of the address, by its query's parameters: `null` when it says nothing of them, `old` when it says
 * them in the form of before the conditions (US-B22c, US-C9, US-D10). What it says that is no condition of this
 * list is left out, and when nothing is left of it, it says nothing.
 */
export function fromAddress(list: ListName, params: Record<string, string>): { groups: VisitorGroups; old: boolean } | null {
    if (params.filter === NONE) return { groups: [], old: false };
    if (params.filter) {
        const groups = knownOnly(list, parse(params.filter));
        return groups.length > 0 ? { groups, old: false } : null;
    }
    const groups = fromOld(list, oldOf(list, params));
    // `any` was how the bots' and the relays' addresses said every status.
    return groups.length > 0 || params.filterStatus === 'any' ? { groups, old: true } : null;
}

/** The filters of before the conditions, which older addresses and older visits hold: each was one, and all were met. */
export interface OldFilters {
    status?: boolean;
    protocol?: string;
    infoPageAvailable?: boolean;
    host?: string;
    identity?: string;
    url?: string;
    name?: string;
    countries?: { inclusive: boolean; values: string[] };
    labels?: { inclusive: boolean; values: string[] };
    /** In percents. */
    uptime7?: number;
    uptime30?: number;
    uptime90?: number;
}

const OLD_ADDRESS = { host: 'filterHost', identity: 'filterIdentity', url: 'filterUrl', name: 'filterName', protocol: 'filterProtocol' };

function oldOf(list: ListName, params: Record<string, string>): OldFilters {
    const yes = (name: string) => params[name] === 'true' ? true : params[name] === 'false' ? false : undefined;
    const several = (name: string) => ({ inclusive: yes(`${name}Inclusive`) ?? false, values: (params[`${name}List`] ?? '').split(',') });
    // The servers' addresses had an uptime as a share, the others' in percents.
    const uptime = (days: number) => +(params[`filterUptime${days}`] ?? 0) * (list === 'servers' ? 100 : 1);
    return {
        ...Object.fromEntries(Object.entries(OLD_ADDRESS).map(([filter, name]) => [filter, params[name]])),
        status: yes('filterStatus'),
        infoPageAvailable: yes('filterInfoPage'),
        countries: several('filterCountries'),
        labels: several('filterLabels'),
        uptime7: uptime(7),
        uptime30: uptime(30),
        uptime90: uptime(90),
    };
}

/** The old filters as conditions: one group of them, or none when they set nothing of this list's. */
export function fromOld(list: ListName, old: OldFilters): VisitorGroups {
    const one = (field: string, asked: string, value: string | undefined): VisitorCondition => ({ field, asked, values: value ? [value] : [] });
    const either = (field: string, value: boolean | undefined, yes: string, no: string) => one(field, 'is', value === undefined ? undefined : value ? yes : no);
    const several = (field: string, given: OldFilters['labels']): VisitorCondition =>
        ({ field, asked: given?.inclusive ? 'is' : 'not', values: given?.values.map(value => value.toLowerCase()) ?? [] });
    const atLeast = (field: string, percent = 0) => one(field, 'min', percent ? String(Math.round(percent)) : undefined);
    return knownOnly(list, [[
        either('status', old.status, 'online', 'offline'),
        one('type', 'is', old.protocol),
        several('location', old.countries),
        either('info', old.infoPageAvailable, 'yes', 'no'),
        several('label', old.labels),
        one('host', 'contains', old.host),
        one('identity', 'contains', old.identity),
        one('address', 'contains', old.url),
        one('name', 'contains', old.name),
        atLeast('uptime7', old.uptime7),
        atLeast('uptime30', old.uptime30),
        atLeast('uptime90', old.uptime90),
    ]]);
}

/** The groups, each with these conditions in place of those it had on their fields, its others kept; one group of them when there was none (US-B4, US-B24, US-B25, US-B26). */
export function withConditions(groups: VisitorGroups, ...conditions: VisitorCondition[]): VisitorGroups {
    const replaced = conditions.map(({ field }) => field);
    return (groups.length > 0 ? groups : [[]])
        .map(group => [...conditions, ...group.filter(({ field }) => !replaced.includes(field))]);
}

// ---- What the catalog is asked for

/** The catalog's names of the fields it names otherwise than the address. */
const CATALOG_FIELD: Record<string, string> = {
    type: 'protocol', location: 'country', info: 'info_page_available', checked: 'last_check', added: 'created_at', address: 'url',
};

const catalogValues = (field: string, values: string[]): (string | boolean)[] => {
    if (field === 'location') return values.map(code => code.toUpperCase());
    if (field === 'info') return values.map(value => value === 'yes');
    return values;
};

function forCatalog({ field: name, asked, values }: VisitorCondition) {
    const field = CATALOG_FIELD[name] ?? name;
    switch (asked) {
        case 'nodata': return { field, asked };
        case 'min': case 'below': return { field, asked, percent: +values[0] };
        case 'last': case 'older': return { field, asked, days: +values[0] };
        case 'contains': case 'lacks': return { field, asked, text: values[0] };
        default: return { field, asked, values: catalogValues(name, values) };
    }
}

/**
 * STUB (US-B66): the catalog cannot be asked for the complaints address yet, so a condition on it narrows nothing:
 * it is met by every server, and a group of nothing else finds them all.
 */
function withoutComplaints(groups: VisitorGroups): VisitorGroups {
    const asked = groups.map(group => group.filter(({ field }) => field !== 'complaints'));
    return asked.some(group => group.length === 0) ? [] : asked;
}

/** The conditions as the catalog is asked for them, `Condition` those of the list the groups are of. */
export const groupsForCatalog = <Condition>(groups: VisitorGroups): Groups<Condition> =>
    withoutComplaints(groups).map(group => group.map(condition => forCatalog(condition) as Condition));
