import type { ListName, QuickFilter, Result, VisitorCondition, VisitorGroups, VisitorStorage, SavedFilters as SavedFiltersPort } from '../ports';
import { knownOnly } from './filters';
import { isGroups } from './remembered-filters';

const TAKEN = 'A filter with this name already exists';

const condition = (field: string, asked: string, ...values: string[]): VisitorCondition => ({ field, asked, values });
const online = condition('status', 'is', 'online');
const reliable = condition('uptime90', 'min', '90');
// An uptime counts from the first check, so a server just added would have 100% without having shown anything.
const known = condition('added', 'older', '90');

/** The website's own, for the servers alone (US-E23, US-E24, US-E24b). */
const PRESETS: Record<ListName, QuickFilter[]> = {
    servers: [
        { name: 'Reliable clearnet', groups: [[online, reliable, known, condition('location', 'not', 'tor', 'yggdrasil', 'i2p')]] },
        { name: 'Reliable Tor', groups: [[online, reliable, known, condition('location', 'is', 'tor')]] },
    ],
    bots: [],
    relays: [],
};

const copy = (groups: VisitorGroups): VisitorGroups =>
    groups.map(group => group.map(({ field, asked, values }) => ({ field, asked, values: [...values] })));
const copyOf = ({ name, groups }: QuickFilter): QuickFilter => ({ name, groups: copy(groups) });
const same = (one: string, other: string) => one.toLowerCase() === other.toLowerCase();

/** The conditions as one text, whatever the order of the groups, their conditions and their values. */
const canonical = (groups: VisitorGroups): string => JSON.stringify(groups
    .map(group => group.map(({ field, asked, values }) => JSON.stringify([field, asked, [...values].sort()])).sort())
    .map(group => JSON.stringify(group)).sort());

/**
 * What the browser kept as saved filters of the list: those that are, with a condition of the list, each name once
 * in any case and none of the website's own, for a file imported can hold anything.
 */
const read = (list: ListName, kept: unknown): QuickFilter[] => {
    if (!Array.isArray(kept)) return [];
    const taken = new Set(PRESETS[list].map(({ name }) => name.toLowerCase()));
    return kept.flatMap(entry => {
        const { name, groups } = (entry ?? {}) as Record<string, unknown>;
        if (typeof name !== 'string' || !isGroups(groups) || taken.has(name.toLowerCase())) return [];
        const conditions = knownOnly(list, groups);
        if (conditions.length === 0) return [];
        taken.add(name.toLowerCase());
        return [{ name, groups: conditions }];
    });
};

/**
 * The quick filters of the lists (US-E12…US-E27). The saved ones are read from the browser each time, as an import
 * puts others there; what the browser does not keep lasts as long as the page.
 */
export class SavedFilters implements SavedFiltersPort {
    private readonly unkept = new Map<ListName, QuickFilter[]>();

    constructor(private readonly storage: VisitorStorage) {}

    presets(list: ListName): QuickFilter[] {
        return PRESETS[list].map(copyOf);
    }

    saved(list: ListName): QuickFilter[] {
        const unkept = this.unkept.get(list);
        if (unkept) return unkept.map(copyOf);
        const kept = this.storage.loadSavedFilters(list);
        return kept.ok ? read(list, kept.value) : [];
    }

    matches(one: VisitorGroups, other: VisitorGroups): boolean {
        return canonical(one) === canonical(other);
    }

    save(list: ListName, name: string, groups: VisitorGroups): Result<void> {
        const to = name.trim();
        const saved = this.saved(list);
        if (this.taken(list, to, saved)) return { ok: false, error: TAKEN };
        this.keep(list, [...saved, { name: to, groups: copy(groups) }]);
        return { ok: true, value: undefined };
    }

    rename(list: ListName, name: string, to: string): Result<void> {
        const trimmed = to.trim();
        const saved = this.saved(list);
        if (this.taken(list, trimmed, saved.filter(filter => filter.name !== name))) return { ok: false, error: TAKEN };
        this.keep(list, saved.map(filter => filter.name === name ? { ...filter, name: trimmed } : filter));
        return { ok: true, value: undefined };
    }

    replace(list: ListName, name: string, groups: VisitorGroups): void {
        this.keep(list, this.saved(list).map(filter => filter.name === name ? { name, groups: copy(groups) } : filter));
    }

    move(list: ListName, name: string, by: -1 | 1): void {
        const saved = this.saved(list);
        const from = saved.findIndex(filter => filter.name === name);
        const to = from + by;
        if (from < 0 || to < 0 || to >= saved.length) return;
        [saved[from], saved[to]] = [saved[to], saved[from]];
        this.keep(list, saved);
    }

    remove(list: ListName, name: string): void {
        this.keep(list, this.saved(list).filter(filter => filter.name !== name));
    }

    private taken(list: ListName, name: string, saved: QuickFilter[]): boolean {
        return [...PRESETS[list], ...saved].some(filter => same(filter.name, name));
    }

    private keep(list: ListName, filters: QuickFilter[]): void {
        if (this.storage.saveSavedFilters(list, filters).ok) this.unkept.delete(list);
        else this.unkept.set(list, filters);
    }
}
