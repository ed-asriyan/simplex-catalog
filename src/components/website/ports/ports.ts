// What `website` offers the app it is in, and what it needs from outside: the catalog as the database has it,
// and the functions that take what a visitor adds. The visitor's browser and the shapes of the world's
// countries are the website's own, reached inside it.

// ---- What every port gives

/**
 * What a port gives when what it does can fail: `ok` and the value, or not `ok` and why, in words the website
 * can show the visitor. A port never throws and its promise never rejects: a failure is this, and nothing else.
 */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

// ---- Lists

export interface Sort<Field> {
    field: Field;
    order: 'asc' | 'desc';
}

/**
 * A page of a list: its size, and its number from 1. Every port that gives a list is asked for a page of it
 * and gives `PageOf`, so no list is cut short where nobody sees it.
 */
export interface Page {
    size: number;
    number: number;
}

/** One page of a list, and how many the list holds in all; a page after the last has no items, and `total` is still all the list holds (US-C11b). */
export interface PageOf<T> {
    items: T[];
    total: number;
}

/** A filter of a list by values: only those with one of them (`inclusive`), or only those with none. */
export interface FilterArray {
    inclusive: boolean;
    values: string[];
}

// ---- Servers

export type Protocol = 'smp' | 'xftp';

/** A server as the table and its page show it: the server, its latest check folded in, and its uptime. */
export interface Server {
    uuid: string;
    protocol: Protocol;
    host: string;
    identity: string;
    /** At its latest check: online, offline, or `null` before its first check. */
    status: boolean | null;
    /** The location of its latest check (`DE`, `TOR`, `I2P`, `YGGDRASIL`); empty before its first check. */
    country: string;
    infoPageAvailable: boolean;
    /** The share of the hours of the period the server was online, 0 to 1; `null` when it was not checked in the last 90 days (US-B51). */
    uptime7: number | null;
    uptime30: number | null;
    uptime90: number | null;
    /** When it was last checked; `null` before its first check. */
    lastCheck: Date | null;
    /** When it was added. */
    createdAt: Date;
    /** The SimpleX address it gave for complaints when it last answered; `null` when it gave none or never answered (US-B40, US-B56). */
    complaintsAddress: string | null;
}

/** One check of a server (US-B40, US-B48). */
export interface ServerCheck {
    uuid: string;
    serverUuid: string;
    status: boolean;
    country: string;
    infoPageAvailable: boolean;
    createdAt: Date;
}

/** How many servers were found online and offline in a location at their latest check (US-B1, US-B2). */
export interface CountryCount {
    country: string;
    active: number;
    inactive: number;
}

/** What the backend is asked to narrow the servers to; each part left out narrows nothing. */
export interface ServerQuery {
    uuid?: string;
    /** Servers whose host contains it, in any case (US-B11). */
    host?: string;
    /** Servers whose identity contains it, in any case (US-B12). */
    identity?: string;
    /** Servers whose uptime over the period is at least it, 0 to 1 (US-B21). */
    minUptime7?: number;
    minUptime30?: number;
    minUptime90?: number;
}

// ---- Bots

/** A bot as its card and its page show it: its profile, its latest check and its uptime. */
export interface Bot {
    uuid: string;
    /** The address it was added with, which **Visit** and **Open the bot** open. */
    address: string;
    name: string;
    description: string | null;
    /** Its image, as a data URI; `null` for none. */
    photo: string | null;
    /** At its latest check: online, offline, or `null` before its first check. */
    status: boolean | null;
    /** The share of the checks of the period that found it online, 0 to 1; 0 for a period with none (US-C28). */
    uptime7: number;
    uptime30: number;
    uptime90: number;
    lastCheck: Date | null;
    createdAt: Date;
}

export interface BotCommand {
    keyword: string;
    label: string;
}

/** What a bot's page shows beyond its card (US-C12). */
export interface BotDetails {
    botUuid: string;
    /** What it wrote first to whoever connected; absent when it wrote nothing. */
    greetingMessage?: string;
    commands: BotCommand[];
}

/** One check of a bot (US-C12, US-C28). */
export interface BotCheck {
    uuid: string;
    botUuid: string;
    status: boolean;
    createdAt: Date;
}

/** The filters of the bots' cards (US-C6, US-C7), and what the backend is asked to narrow them to. */
export interface BotsFilter {
    /** Bots online, or offline, at their latest check; left out, all. */
    status?: boolean;
    /** Bots whose name or description contains it, in any case. */
    text?: string;
    uuids?: FilterArray;
    uptime7?: number;
    uptime30?: number;
    uptime90?: number;
}

export type BotsSortField = 'is_online' | 'address' | 'uptime7' | 'uptime30' | 'uptime90' | 'lastCheck';

// ---- Relays

/** A relay as its row and its page show it: its profile, its latest check and its uptime. */
export interface Relay {
    uuid: string;
    url?: string;
    name: string;
    /** Its image, as a data URI; `null` for none. */
    photo: string | null;
    /** At its latest check: online or offline. */
    status: boolean | null;
    /** The share of the checks of the period that found it online, 0 to 1; 0 for a period with none (US-D24). */
    uptime7: number;
    uptime30: number;
    uptime90: number;
    lastCheck: Date | null;
    createdAt: Date;
}

/** One check of a relay (US-D14, US-D24). */
export interface RelayCheck {
    uuid: string;
    relayUuid: string;
    status: boolean;
    createdAt: Date;
}

/** The filters of the relays' table (US-D6…US-D10), and what the backend is asked to narrow them to. */
export interface RelaysFilter {
    /** Relays online, or offline, at their latest check; left out, all. */
    status?: boolean;
    /** Relays whose address contains it, in any case. */
    url?: string;
    /** Relays whose name contains it, in any case. */
    name?: string;
    uuids?: FilterArray;
    uptime7?: number;
    uptime30?: number;
    uptime90?: number;
}

export type RelaysSortField = 'is_online' | 'url' | 'name' | 'uptime7' | 'uptime30' | 'uptime90' | 'last_check' | 'created_at';

// ---- The component

/** Shows the website in the page. */
export interface Inbound {
    /** Mounts the pages in the element given; the routes are the page's address. */
    mount(target: HTMLElement): void;
}

/**
 * The catalog as the database has it, and the functions that take what a visitor adds. Each gives a `Result`;
 * a list is a page of it.
 */
export interface Outbound {
    /** The page of the servers the query lets through, in an order that stays the same from page to page, and how many it lets through in all (US-B5, US-B10…US-B29, US-B40). */
    listServers(query: ServerQuery, page: Page): Promise<Result<PageOf<Server>>>;
    /** The page of the checks of the servers given, oldest first (US-B35, US-B40). */
    serverChecks(serverUuids: string[], page: Page): Promise<Result<PageOf<ServerCheck>>>;
    /** How many servers have this identity, the server `except` not counted (US-B40). */
    countWithIdentity(identity: string, except: string): Promise<Result<number>>;
    /** The page of the servers online and offline at their latest check, per location; a location none was checked in is not in it (US-B1…US-B4, US-B16). */
    countries(page: Page): Promise<Result<PageOf<CountryCount>>>;

    /** The page of the approved bots the filter lets through, sorted, and how many it lets through in all, also for a page after the last; bots equal in the sort field come by their names, `A` to `Z` (US-C1, US-C6…US-C11b). */
    listBots(filter: BotsFilter, sort: Sort<BotsSortField>, page: Page): Promise<Result<PageOf<Bot>>>;
    /** The commands and first message of a bot; `null` when the catalog lists no such bot (US-C12, US-C15, US-C23). */
    botDetails(botUuid: string): Promise<Result<BotDetails | null>>;
    /** The page of the checks of the bots given, oldest first (US-C12, US-C28). */
    botChecks(botUuids: string[], page: Page): Promise<Result<PageOf<BotCheck>>>;

    /** The page of the relays a check has reached that the filter lets through, sorted, and how many it lets through in all (US-D1, US-D6…US-D13). */
    listRelays(filter: RelaysFilter, sort: Sort<RelaysSortField>, page: Page): Promise<Result<PageOf<Relay>>>;
    /** The page of the checks of the relays given, oldest first (US-D14, US-D24). */
    relayChecks(relayUuids: string[], page: Page): Promise<Result<PageOf<RelayCheck>>>;

    /**
     * Hands a function what a visitor entered: `ok` once it has taken it; otherwise its error is the function's
     * answer, to show as it is, or why it could not be reached (US-B47, US-C18, US-C20, US-D20).
     */
    addServer(uri: string): Promise<Result<void>>;
    addBot(url: string): Promise<Result<void>>;
    addRelay(url: string): Promise<Result<void>>;
}

/** What the build gives the website; a key it does not give turns off what it is the key of. */
export interface Settings {
    /** The address the website is served at, which error reports trace requests to. */
    url?: string;
    /** The build's mode (`production`, `staging`, `development`); anything but production says so on every page. */
    environment: string;
    isProduction: boolean;
    /** Sentry's key; without it, no error reports. */
    sentryDsn?: string;
    /** Google Analytics' measurement id; without it, no analytics. */
    analyticsMeasurementId?: string;
    /** The SimpleX group the menu and the footer invite to. */
    simplexGroupLink?: string;
}
