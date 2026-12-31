// What the website's logic needs from outside: the catalog and the functions (the component's `Outbound`), the
// visitor's browser, the world map. The adapters implement these; the website's logic calls them, and nothing else of it reaches outside. What can fail gives
// a `Result`, and a list is a page of it (`types.ts`): an adapter catches what is thrown behind it.

import type {
    Bot, BotCheck, BotCondition, BotDetails, CountryCount, Groups, Labels, ListName, Page, PageOf, Relay, RelayCheck,
    RelayCondition, RelaysSortField, Result, Server, ServerCheck, ServerCondition, ServersSortField, Sort, TableName,
    WorldTopology,
} from './types';

/** The catalog's servers, as the backend has them. */
export interface ServersRead {
    /** The page of the servers the groups let through, sorted, and how many they let through in all (US-B5, US-B10…US-B29, US-B40). */
    list(groups: Groups<ServerCondition>, sort: Sort<ServersSortField>, page: Page): Promise<Result<PageOf<Server>>>;

    /** The page of the checks of the servers given, oldest first (US-B35, US-B40). */
    checks(serverUuids: string[], page: Page): Promise<Result<PageOf<ServerCheck>>>;

    /** How many servers have this identity, the server `except` not counted (US-B40). */
    countWithIdentity(identity: string, except: string): Promise<Result<number>>;

    /** The page of the servers online and offline at their latest check, per location; a location none was checked in is not in it (US-B1…US-B4, US-B16). */
    countries(page: Page): Promise<Result<PageOf<CountryCount>>>;
}

/** The catalog's bots, as the backend has them: approved bots only. */
export interface BotsRead {
    /** The page of the bots the groups let through whose name or description contains the text, the latest checked first, and how many there are in all, also for a page after the last (US-C1, US-C6…US-C11b). */
    list(groups: Groups<BotCondition>, text: string, page: Page): Promise<Result<PageOf<Bot>>>;

    /** The commands and first message of a bot; `null` when the backend knows no such bot (US-C12, US-C15, US-C23). */
    details(botUuid: string): Promise<Result<BotDetails | null>>;

    /** The page of the checks of the bots given, oldest first (US-C12, US-C28). */
    checks(botUuids: string[], page: Page): Promise<Result<PageOf<BotCheck>>>;
}

/** The catalog's relays, as the backend has them: those a check has reached. */
export interface RelaysRead {
    /** The page of the relays the groups let through, sorted, and how many they let through in all (US-D1, US-D6…US-D13). */
    list(groups: Groups<RelayCondition>, sort: Sort<RelaysSortField>, page: Page): Promise<Result<PageOf<Relay>>>;

    /** The page of the checks of the relays given, oldest first (US-D14, US-D24). */
    checks(relayUuids: string[], page: Page): Promise<Result<PageOf<RelayCheck>>>;
}

/**
 * Hands the backend what a visitor entered. Each is `ok` once the backend has taken it; otherwise its error is
 * the backend's answer, to show as it is (US-B47, US-C18, US-C20, US-D20).
 */
export interface Submission {
    addServer(uri: string): Promise<Result<void>>;
    addBot(url: string): Promise<Result<void>>;
    addRelay(url: string): Promise<Result<void>>;
}

/**
 * What the browser keeps of the visitor's own, there between visits, for this visitor only. What earlier
 * visits kept is read as they left it (US-B23, US-B30, US-B38, US-C10, US-D10).
 */
export interface VisitorStorage {
    /** The filters of a list as they were saved last; `null` when there are none, an error when the browser does not let them be read. */
    loadFilters(list: ListName): Result<unknown | null>;
    /** An error when the browser did not keep them. */
    saveFilters(list: ListName, filters: unknown): Result<void>;
    /** Forgets the filters of a list, as if it was never filtered here (US-F4). */
    removeFilters(list: ListName): Result<void>;

    /** The saved filters of a list, as they were saved last; `null` when there are none, an error when the browser does not let them be read (US-E14). */
    loadSavedFilters(list: ListName): Result<unknown | null>;
    /** An error when the browser did not keep them. */
    saveSavedFilters(list: ListName, filters: unknown): Result<void>;

    /** The labels of the servers; `null` when there are none, an error when the browser does not let them be read. */
    loadLabels(): Result<Labels | null>;
    /** An error when the browser did not keep them. */
    saveLabels(labels: Labels): Result<void>;

    /** The theme chosen last, as it was saved; `null` when there is none, an error when the browser does not let it be read (US-A17). */
    loadTheme(): Result<unknown | null>;
    /** An error when the browser did not keep it. */
    saveTheme(theme: string): Result<void>;

    /** The columns hidden in the table, as they were saved last; `null` when there are none, an error when the browser does not let them be read (US-B58, US-D26). */
    loadHiddenColumns(table: TableName): Result<unknown | null>;
    /** An error when the browser did not keep them. */
    saveHiddenColumns(table: TableName, columns: string[]): Result<void>;
}

/** The visitor's clipboard (US-B6, US-C14, US-D2, US-D15). */
export interface Clipboard {
    /** An error when the browser did not let it be written. */
    copy(text: string): Promise<Result<void>>;
}

/** The files a visitor saves and opens (US-F2, US-F3). */
export interface Files {
    /** Makes the browser save the contents as a file of that name and type. */
    save(name: string, contents: string, type: string): void;

    /** Lets the visitor choose a file of that type, and gives its text; `null` when none is chosen, an error when it cannot be read. */
    open(type: string): Promise<Result<string | null>>;
}

/** The shapes of the world's countries. */
export interface WorldMap {
    /** An error when they cannot be had, and the map says so (US-B2). */
    countries(): Promise<Result<WorldTopology>>;
}

/** Where the website is served from, and what time it is there: they name the file the labels are saved to (US-F2). */
export interface Environment {
    /** The host the website is served from. */
    host: string;
    now(): Date;
}

export interface OutboundPorts {
    servers: ServersRead;
    bots: BotsRead;
    relays: RelaysRead;
    submission: Submission;
    storage: VisitorStorage;
    clipboard: Clipboard;
    files: Files;
    worldMap: WorldMap;
    environment: Environment;
}
