import type {
    Environment, Export, Files, Import, Labels, ListName, Result, ServerLabels, TableName, Theme, VisitorStorage, Transfer as TransferPort,
} from '../ports';

const FILE_TYPE = 'application/json';
const NOT_EXPORT = 'The file is not an export of SimpleX Catalog';

const LISTS: ListName[] = ['servers', 'bots', 'relays'];
const TABLES: TableName[] = ['servers', 'relays'];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');
const isTheme = (value: unknown): value is Theme => value === 'light' || value === 'dark';

/** The labels of an object whose every value is a list of servers' ids; `null` of anything else. */
const labelsOf = (value: unknown): Labels | null =>
    isObject(value) && Object.values(value).every(isTexts) ? { added: [], ignored: [], ...value as Labels } : null;

/** A part of an export, with a list under each of the names; `null` when one of them is something else. */
const lists = <Name extends string>(value: unknown, names: Name[]): Record<Name, unknown[]> | null => {
    const part = value ?? {};
    if (!isObject(part)) return null;
    const entries = names.map(name => [name, part[name] ?? []] as const);
    return entries.every(([, list]) => Array.isArray(list)) ? Object.fromEntries(entries) as Record<Name, unknown[]> : null;
};

/** What the file holds, of the two kinds there are; `null` when it is neither. */
const importOf = (value: unknown): Import | null => {
    if (!isObject(value)) return null;
    if (!('version' in value)) {
        const labels = labelsOf(value);
        return labels && ('added' in value || 'ignored' in value) ? { everything: false, labels } : null;
    }
    const filters = value.filters ?? {};
    const savedFilters = lists(value.savedFilters, LISTS);
    const hiddenColumns = lists(value.hiddenColumns, TABLES);
    const labels = labelsOf(value.labels ?? {});
    const { theme } = value;
    if (value.version !== 1 || !isObject(filters) || !savedFilters || !hiddenColumns || !labels || (theme !== undefined && !isTheme(theme))) return null;
    return {
        everything: true,
        contents: {
            version: 1, filters, savedFilters: savedFilters as Export['savedFilters'], labels,
            hiddenColumns: hiddenColumns as Export['hiddenColumns'], ...(theme === undefined ? {} : { theme }),
        },
    };
};

/**
 * Everything the browser keeps for the visitor, to a file and back (US-F2…US-F5). The file has each part as the
 * browser keeps it, so what reads it from the browser reads it from a file too, and takes of it what it knows. The
 * labels go through their own port, which holds them for the page.
 */
export class Transfer implements TransferPort {
    constructor(
        private readonly storage: VisitorStorage,
        private readonly files: Files,
        private readonly environment: Environment,
        private readonly labels: ServerLabels,
    ) {}

    export(): void {
        const kept = <T>(result: Result<T>): T | null => result.ok ? result.value : null;
        const list = (value: unknown) => Array.isArray(value) ? value : [];
        const theme = kept(this.storage.loadTheme());
        const contents = {
            version: 1,
            filters: Object.fromEntries(LISTS.flatMap(name => {
                const filters = kept(this.storage.loadFilters(name));
                return filters === null ? [] : [[name, filters]];
            })),
            savedFilters: Object.fromEntries(LISTS.map(name => [name, list(kept(this.storage.loadSavedFilters(name)))])),
            labels: this.labels.current(),
            hiddenColumns: Object.fromEntries(TABLES.map(name => [name, list(kept(this.storage.loadHiddenColumns(name)))])),
            ...(isTheme(theme) ? { theme } : {}),
        };
        this.files.save(`${this.environment.host}_${this.environment.now().toISOString()}.json`, JSON.stringify(contents), FILE_TYPE);
    }

    async read(): Promise<Result<Import | null>> {
        const chosen = await this.files.open(FILE_TYPE);
        if (!chosen.ok) return chosen;
        if (chosen.value === null) return { ok: true, value: null };
        let parsed: unknown;
        try {
            parsed = JSON.parse(chosen.value);
        } catch {
            return { ok: false, error: NOT_EXPORT };
        }
        const given = importOf(parsed);
        return given ? { ok: true, value: given } : { ok: false, error: NOT_EXPORT };
    }

    replace(imported: Import): void {
        if (!imported.everything) {
            this.labels.replace(imported.labels);
            return;
        }
        const { filters, savedFilters, labels, hiddenColumns, theme } = imported.contents;
        this.labels.replace(labels);
        for (const list of LISTS) {
            if (filters[list] === undefined) this.storage.removeFilters(list);
            else this.storage.saveFilters(list, filters[list]);
            this.storage.saveSavedFilters(list, savedFilters[list]);
        }
        for (const table of TABLES) this.storage.saveHiddenColumns(table, hiddenColumns[table]);
        if (theme) this.storage.saveTheme(theme);
    }
}
