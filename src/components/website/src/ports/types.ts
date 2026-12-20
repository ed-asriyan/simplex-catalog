// The values the website's logic and pages exchange: those of its ports (`src/ports/website/ports.ts`), and what a
// list is asked for and the visitor keeps.

export type * from '../../../../ports/website/ports';
import type { FilterArray, Protocol } from '../../../../ports/website/ports';

/** The filters of the servers' table (US-B10…US-B26), as the page's address and the visitor's browser keep them. */
export interface ServersFilter {
    labels?: FilterArray;
    /** `'unknown'`, for the servers not checked yet, is read back from the page's address as no filter (US-B14b). */
    status?: boolean | 'unknown';
    countries?: FilterArray;
    identity?: string;
    uuid?: string;
    infoPageAvailable?: boolean;
    host?: string;
    protocol?: Protocol;
    uptime7?: number;
    uptime30?: number;
    uptime90?: number;
}

export type ServersSortField =
    | 'status' | 'host' | 'identity' | 'country' | 'protocol'
    | 'uptime7' | 'uptime30' | 'uptime90' | 'last_check' | 'info_page_available' | 'created_at';

// ---- The visitor's

/** The lists whose filters the browser remembers. */
export type ListName = 'servers' | 'bots' | 'relays';

/** The labels a visitor gives servers, `added` (✅) and `ignored` (🚫): for each, the ids of the servers that have it (US-B30). */
export type Labels = Record<string, string[]>;

// ---- The world map

/** A TopoJSON topology whose `countries` object holds a geometry per country, its `id` the country's numeric ISO code. */
export interface WorldTopology {
    type: 'Topology';
    objects: { countries: unknown };
    arcs: unknown[];
    transform?: unknown;
}
