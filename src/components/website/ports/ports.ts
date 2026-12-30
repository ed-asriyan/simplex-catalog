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

// ---- What a list is narrowed by (epic E)

/** The field is one of the values (`is`), or none of them (`not`): with no values, nothing is, and everything is not. */
export interface OneOf<Field, Value> {
    field: Field;
    asked: 'is' | 'not';
    values: Value[];
}

/** The field contains the text, or does not (`lacks`), in any case; every character of it stands for itself. */
export interface Text<Field> {
    field: Field;
    asked: 'contains' | 'lacks';
    text: string;
}

/** The uptime over the period, in whole percents as a list shows it, is at least the number (`min`), or below it; or there is none (`nodata`). */
export type Uptime =
    | { field: 'uptime7' | 'uptime30' | 'uptime90'; asked: 'min' | 'below'; percent: number }
    | { field: 'uptime7' | 'uptime30' | 'uptime90'; asked: 'nodata' };

/** The time is in the last days (`last`), or longer ago than them (`older`). */
export interface Time {
    field: 'last_check' | 'created_at';
    asked: 'last' | 'older';
    days: number;
}

/** What has a value in the field, `hasdata`, or has none, `nodata`, whatever the value is (US-B66). */
export interface Presence<Field extends string> {
    field: Field;
    asked: 'hasdata' | 'nodata';
}

/**
 * What a list is narrowed to: what meets every condition of at least one group; with no group, everything. What has
 * no value in a condition's field meets it only when it asks `not`, `lacks` or `nodata`.
 */
export type Groups<Condition> = Condition[][];

// ---- Servers

export type Protocol = 'smp' | 'xftp';

/** A server as the table and its page show it: the server, what the checks found of it and its host, its latest check folded in, and its uptime. */
export interface Server {
    uuid: string;
    protocol: Protocol;
    /** Its host, without a port (US-B5, US-B11). */
    host: string;
    /** Its port, written after its host; `null` for the default of its protocol, which is not written (US-B5…US-B7, US-B40). */
    port: number | null;
    identity: string;
    /** At its latest check: online, offline, or `null` before its first check. */
    status: boolean | null;
    /** The location of its host (`DE`, `TOR`, `I2P`, `YGGDRASIL`); empty until a check has found it (US-B49). */
    country: string;
    /** Whether the latest check of it found an info page at its port (US-B50). */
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
    createdAt: Date;
}

/** How many servers in a location were found online and offline at their latest check (US-B1, US-B2). */
export interface CountryCount {
    country: string;
    active: number;
    inactive: number;
}

/** What can be asked of the servers (US-B10…US-B21): `unknown` is the status before the first check, and there is no info page until a check has found one. The visitor's labels are asked for as the servers that have them, by `uuid` (US-B20); a request has room for some 200 of them, and one with more is an error. */
export type ServerCondition =
    | OneOf<'uuid', string>
    | OneOf<'status', 'online' | 'offline' | 'unknown'>
    | OneOf<'protocol', Protocol>
    /** The locations as `Server.country` has them. */
    | OneOf<'country', string>
    | OneOf<'info_page_available', boolean>
    /** `Server.complaintsAddress`: a server has none before its first check, and one that stopped answering keeps the one it gave (US-B66). */
    | Presence<'complaints_address'>
    | Text<'host' | 'identity'>
    | Uptime
    | Time;

/** What the servers are sorted by: each column of their table but the labels (US-B27). */
export type ServersSortField =
    | 'host' | 'protocol' | 'country' | 'status' | 'uptime7' | 'uptime30' | 'uptime90' | 'last_check' | 'created_at';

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
    /** The share of the checks of the period that found it online, 0 to 1; `null` for a period with none (US-C28). */
    uptime7: number | null;
    uptime30: number | null;
    uptime90: number | null;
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

/** What can be asked of the bots (US-C7…US-C7c). */
export type BotCondition =
    | OneOf<'uuid', string>
    | OneOf<'status', 'online' | 'offline' | 'unknown'>
    | Uptime
    | Time;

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
    /** The share of the checks of the period that found it online, 0 to 1; `null` for a period with none (US-D24). */
    uptime7: number | null;
    uptime30: number | null;
    uptime90: number | null;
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

/** What can be asked of the relays (US-D6…US-D9). */
export type RelayCondition =
    | OneOf<'uuid', string>
    | OneOf<'status', 'online' | 'offline'>
    | Text<'name' | 'url'>
    | Uptime
    | Time;

/** What the relays are sorted by: each column of their table (US-D11). */
export type RelaysSortField = 'name' | 'url' | 'is_online' | 'uptime7' | 'uptime30' | 'uptime90' | 'last_check' | 'created_at';

// ---- The component

/** Shows the website in the page. */
export interface Inbound {
    /** Mounts the pages in the element given; the routes are the page's address. */
    mount(target: HTMLElement): void;
}

/**
 * The catalog as the database has it, and the functions that take what a visitor adds. Each gives a `Result`;
 * a list is a page of it. The database narrows, sorts and pages: no more of a list is given than the page asked for,
 * and a page past the last has no items. What has no value in the field a list is sorted by is as less than any.
 */
export interface Outbound {
    /** The page of the servers the groups let through, sorted, those equal in the sort field in an order that stays the same from page to page, and how many they let through in all (US-B5, US-B10…US-B29, US-B40). */
    listServers(groups: Groups<ServerCondition>, sort: Sort<ServersSortField>, page: Page): Promise<Result<PageOf<Server>>>;
    /** The page of the checks of the servers given, oldest first (US-B35, US-B40). */
    serverChecks(serverUuids: string[], page: Page): Promise<Result<PageOf<ServerCheck>>>;
    /** How many servers have this identity, the server `except` not counted (US-B40). */
    countWithIdentity(identity: string, except: string): Promise<Result<number>>;
    /** The page of the servers online and offline at their latest check, per location; a location with none checked is not in it (US-B1…US-B4, US-B16). */
    countries(page: Page): Promise<Result<PageOf<CountryCount>>>;

    /**
     * The page of the approved bots the groups let through whose name or description contains the text, in any case,
     * every one with an empty text; the latest checked first, those checked at the same time by their names, `A` to `Z`;
     * and how many there are in all (US-C1, US-C6…US-C11b, US-C31, US-C31b).
     */
    listBots(groups: Groups<BotCondition>, text: string, page: Page): Promise<Result<PageOf<Bot>>>;
    /** The commands and first message of a bot; `null` when the catalog lists no such bot (US-C12, US-C15, US-C23). */
    botDetails(botUuid: string): Promise<Result<BotDetails | null>>;
    /** The page of the checks of the bots given, oldest first (US-C12, US-C28). */
    botChecks(botUuids: string[], page: Page): Promise<Result<PageOf<BotCheck>>>;

    /** The page of the relays a check has reached that the groups let through, sorted, those equal in the sort field in an order that stays the same from page to page, and how many they let through in all (US-D1, US-D6…US-D13, US-D28, US-D28b). */
    listRelays(groups: Groups<RelayCondition>, sort: Sort<RelaysSortField>, page: Page): Promise<Result<PageOf<Relay>>>;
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
