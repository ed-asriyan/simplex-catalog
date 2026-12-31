// The values the website's logic and pages exchange: those of its ports (`src/components/website/ports/ports.ts`),
// and what a list is asked for and the visitor keeps.

export type * from '../../../ports/ports';

// ---- What a list is asked for

/**
 * A condition as the visitor builds it, the page's address says it and the browser keeps it (epic E): the field's
 * and the question's names in the address, and the values as they are chosen or typed.
 */
export interface VisitorCondition {
    field: string;
    asked: string;
    values: string[];
}

/** Finds what meets every condition of at least one group; with no group, everything. */
export type VisitorGroups = VisitorCondition[][];

/** What a list was narrowed by: its conditions, and what was typed in its search, empty for nothing. */
export interface Filters {
    groups: VisitorGroups;
    text: string;
}

/** A quick filter of a list: its name and the conditions it puts there (US-E14, US-E23). */
export interface QuickFilter {
    name: string;
    groups: VisitorGroups;
}

/** What an export holds: what the browser keeps for the visitor, each as it keeps it (US-F2). */
export interface Export {
    version: 1;
    filters: Partial<Record<ListName, unknown>>;
    savedFilters: Record<ListName, QuickFilter[]>;
    labels: Labels;
    hiddenColumns: Record<TableName, string[]>;
    /** Absent when none was chosen. */
    theme?: Theme;
}

/** What a chosen file holds: everything a browser keeps, or labels alone (US-F3, US-F3c). */
export type Import =
    | { everything: true; contents: Export }
    | { everything: false; labels: Labels };

/** How many a list has online, and in all (US-C1, US-D1). */
export interface ListCounts {
    online: number;
    all: number;
}

// ---- The visitor's

/** The lists whose filters the browser remembers. */
export type ListName = 'servers' | 'bots' | 'relays';

/** The labels a visitor gives servers, `added` (✅) and `ignored` (🚫): for each, the ids of the servers that have it (US-B30). */
export type Labels = Record<string, string[]>;

export type Theme = 'light' | 'dark';

/** The lists whose columns can be hidden. */
export type TableName = 'servers' | 'relays';

// ---- The world map

/** A TopoJSON topology whose `countries` object holds a geometry per country, its `id` the country's numeric ISO code. */
export interface WorldTopology {
    type: 'Topology';
    objects: { countries: unknown };
    arcs: unknown[];
    transform?: unknown;
}
