// STUB of the filters' logic (epic E), for the stages after this one to design, test and write: what an address
// says, and which of a list meets the conditions. The catalog is not asked for less: the whole list is read
// and narrowed here, so the pages can be used on what the database holds.

import type { Bot, Labels, ListName, PageOf, Relay, Server } from '@/ports';
import { condition, type Condition, type Groups } from '@/components/filters/conditions';
import { convertUTCDateToLocalDate } from '@/utils';

type Item = Server | Bot | Relay;

/** The conditions of a first visit (US-B23, US-C10, US-D10b). */
export const firstVisit = (): Groups => [[condition('status', 'is', 'online')]];

export function toAddress(groups: Groups): string {
    if (groups.length === 0) return 'none';
    return groups.map(group => group
        .map(({ field, asked, values }) => [field, asked, values.map(encodeURIComponent).join(',')].filter(Boolean).join(':'))
        .join(';')).join('|');
}

function parse(text: string): Groups {
    if (text === 'none') return [];
    return text.split('|').map(group => group.split(';').map((part): Condition => {
        const [field, asked, values = ''] = part.split(':');
        return { field, asked, values: values.split(',').filter(Boolean).map(decodeURIComponent) };
    }).filter(({ field, asked }) => field && asked)).filter(group => group.length > 0);
}

/** The filters as the addresses of before the conditions had them (US-B22c, US-C9, US-D10). */
function parseOld(list: ListName, params: Record<string, string>): Groups | null {
    const old = Object.keys(params).filter(name => name.startsWith('filter') && params[name] !== '');
    if (old.length === 0) return null;
    const read = (name: string) => params[name] ?? '';
    const group: Condition[] = [];
    const several = (field: string, name: string) => {
        const values = read(`${name}List`).toLowerCase().split(',').filter(Boolean);
        if (values.length) group.push(condition(field, params[`${name}Inclusive`] === 'true' ? 'is' : 'not', ...values));
    };
    if (params.filterStatus === 'true' || params.filterStatus === 'false') group.push(condition('status', 'is', params.filterStatus === 'true' ? 'online' : 'offline'));
    if (params.filterProtocol) group.push(condition('type', 'is', params.filterProtocol));
    several('location', 'filterCountries');
    if (params.filterInfoPage) group.push(condition('info', 'is', params.filterInfoPage === 'true' ? 'yes' : 'no'));
    several('label', 'filterLabels');
    for (const [name, field] of [['Host', 'host'], ['Identity', 'identity'], ['Url', 'address'], ['Name', 'name']]) {
        if (params[`filter${name}`]) group.push(condition(field, 'contains', read(`filter${name}`)));
    }
    for (const days of [7, 30, 90]) {
        const value = +(params[`filterUptime${days}`] ?? 0);
        if (value) group.push(condition(`uptime${days}`, 'min', String(Math.round(list === 'servers' ? value * 100 : value))));
    }
    return group.length ? [group] : [];
}

/** What the address filters by; `null` when it says nothing of it. `old` when it says so in the old way. */
export function fromAddress(list: ListName, params: Record<string, string>): { groups: Groups; old: boolean } | null {
    if (params.filter) return { groups: parse(params.filter), old: false };
    const groups = parseOld(list, params);
    return groups && { groups, old: true };
}

const DAY = 24 * 3600e3;

function valueOf(item: Item, field: string, labels: Labels): string | string[] | number | null {
    const any = item as unknown as Record<string, unknown>;
    switch (field) {
        case 'status': return item.status === null ? 'unknown' : item.status ? 'online' : 'offline';
        case 'type': return any.protocol as string;
        case 'location': return (any.country as string).toLowerCase() || null;
        case 'info': return any.infoPageAvailable ? 'yes' : 'no';
        case 'address': return any.url as string;
        case 'label': {
            const set = Object.keys(labels).filter(label => labels[label].includes(item.uuid));
            return set.length ? set : 'none';
        }
        case 'uptime7': case 'uptime30': case 'uptime90': {
            const share = any[field] as number | null;
            return share === null ? null : Math.round(share * 100);
        }
        case 'checked': return item.lastCheck && (Date.now() - convertUTCDateToLocalDate(item.lastCheck).getTime()) / DAY;
        case 'added': return (Date.now() - convertUTCDateToLocalDate(item.createdAt).getTime()) / DAY;
        default: return any[field] as string;
    }
}

function meets(item: Item, { field, asked, values }: Condition, labels: Labels): boolean {
    const value = valueOf(item, field, labels);
    if (value === null || value === undefined) return ['not', 'lacks', 'nodata'].includes(asked);
    const has = [value].flat();
    const text = String(value).toLowerCase();
    switch (asked) {
        case 'is': return values.some(wanted => has.includes(wanted));
        case 'not': return !values.some(wanted => has.includes(wanted));
        case 'contains': return text.includes(values[0].toLowerCase());
        case 'lacks': return !text.includes(values[0].toLowerCase());
        case 'min': return +value >= +values[0];
        case 'below': return +value < +values[0];
        case 'last': return +value <= +values[0];
        case 'older': return +value > +values[0];
        default: return false;
    }
}

export function find<T extends Item>(all: T[], groups: Groups, labels: Labels, text: string, page: { size: number; number: number }): PageOf<T> {
    const wanted = text.trim().toLowerCase();
    const found = all
        .filter(item => groups.length === 0 || groups.some(group => group.every(condition => meets(item, condition, labels))))
        .filter(item => !wanted || `${(item as Bot).name} ${(item as Bot).description ?? ''}`.toLowerCase().includes(wanted));
    const start = (page.number - 1) * page.size;
    return { items: found.slice(start, start + page.size), total: found.length };
}
