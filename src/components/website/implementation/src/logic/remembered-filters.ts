import type { Filters, ListName, VisitorCondition, VisitorGroups, VisitorStorage, RememberedFilters as RememberedFiltersPort } from '../ports';
import { fromOld, knownOnly, type OldFilters } from './filters';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

const isCondition = (value: unknown): value is VisitorCondition =>
    isObject(value) && typeof value.field === 'string' && typeof value.asked === 'string' && isTexts(value.values);
export const isGroups = (value: unknown): value is VisitorGroups =>
    Array.isArray(value) && value.every(group => Array.isArray(group) && group.every(isCondition));

/** What a visit from before the conditions kept, of the kinds it kept them: an uptime as a share. */
function oldOf(kept: Record<string, unknown>): OldFilters {
    const text = (name: string) => typeof kept[name] === 'string' ? kept[name] : undefined;
    const yes = (name: string) => typeof kept[name] === 'boolean' ? kept[name] : undefined;
    const percent = (name: string) => typeof kept[name] === 'number' ? kept[name] * 100 : undefined;
    const several = (name: string) => {
        const given = kept[name];
        return isObject(given) && isTexts(given.values) ? { inclusive: given.inclusive === true, values: given.values } : undefined;
    };
    return {
        status: yes('status'), protocol: text('protocol'), infoPageAvailable: yes('infoPageAvailable'),
        host: text('host'), identity: text('identity'), url: text('url'), name: text('name'),
        countries: several('countries'), labels: several('labels'),
        uptime7: percent('uptime7'), uptime30: percent('uptime30'), uptime90: percent('uptime90'),
    };
}

/** The filters a list was last left with, in this browser (US-B23, US-C10, US-D10b). */
export class RememberedFilters implements RememberedFiltersPort {
    constructor(private readonly storage: VisitorStorage) {}

    recall(list: ListName): Filters | null {
        const read = this.storage.loadFilters(list);
        if (!read.ok || !isObject(read.value)) return null;
        const kept = read.value;
        const text = typeof kept.text === 'string' ? kept.text : '';
        if ('groups' in kept) {
            if (!isGroups(kept.groups)) return null;
            const groups = knownOnly(list, kept.groups);
            // No condition is what was left when none was; what was left and is none of the list's is not.
            return groups.length > 0 || kept.groups.length === 0 ? { groups, text } : null;
        }
        const groups = fromOld(list, oldOf(kept));
        return groups.length > 0 || text ? { groups, text } : null;
    }

    remember(list: ListName, filters: Filters): void {
        this.storage.saveFilters(list, filters);
    }
}
