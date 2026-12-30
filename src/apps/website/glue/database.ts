// The network half of the website's glue to the database: the catalog as the database has it, read through
// supabase-js with the public key, from the views and tables the policies let `anon` use. Every list is
// read a page at a time, with `range` and an exact count, so the backend's limit on the rows of one answer never cuts
// a list short where nobody sees it; a page past the last one is no error, but no rows and the count. What a
// list is narrowed by is PostgREST's own filters, in the request's address: the gateway takes some 8 KB of it, the ids
// of some 200 servers.

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
    Bot, BotCheck, BotCondition, BotDetails, CountryCount, Groups, OneOf, Page, PageOf, Presence, Protocol, Relay, RelayCheck,
    RelayCondition, RelaysSortField, Result, Server, ServerCheck, ServerCondition, ServersSortField, Sort, Text, Time, Uptime,
} from '../../../components/website/ports/ports';
import { attempt, err, ok, rangeOf } from './result';

/** What PostgREST answers when the page asked for starts past the last row. */
const RANGE_NOT_SATISFIABLE = 'PGRST103';

type Query = any;
type Row = Record<string, unknown>;

/**
 * The page of the rows `select` lets through, `narrow` applied to it, and how many it lets through in all.
 * When the page is past the last, the first row is asked for, for its count.
 */
async function readPage<T>(
    select: () => Query, narrow: (query: Query) => Query, page: Page, parse: (row: Row) => T,
): Promise<Result<PageOf<T>>> {
    const [from, to] = rangeOf(page);
    const { data, count, error } = await narrow(select()).range(from, to);
    if (error?.code === RANGE_NOT_SATISFIABLE) {
        const { count: total, error: countError } = await narrow(select()).range(0, 0);
        if (countError) return err(countError.message);
        return ok({ items: [], total: total ?? 0 });
    }
    if (error) return err(error.message);
    return ok({ items: (data as Row[]).map(parse), total: count ?? 0 });
}

const date = (value: unknown): Date | null => value ? new Date(value as string) : null;

/** Sorted by the field, what has no value in it as less than any. */
const sorted = <Field extends string>(query: Query, { field, order }: Sort<Field>): Query =>
    query.order(field, { ascending: order === 'asc', nullsFirst: order === 'asc' });

// ---- Conditions

type Condition = OneOf<string, string | boolean> | Text<string> | Uptime | Time | Presence<string>;

/** The day in milliseconds, and the most days a date can go back by. */
const DAY = 24 * 60 * 60 * 1000;
const MAX_DAYS = 100_000;

/** A value as a logic tree reads it: quoted, so that none of its characters ends it. */
const quoted = (value: string): string => `"${value.replace(/[\\"]/g, '\\$&')}"`;

/** The text anywhere in a column, in any case, as a regular expression in which every character stands for itself: `ilike` would take `*` for any text. */
const containing = (text: string): string => `imatch.${quoted(text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'))}`;

/** What a column of `true`, `false` and null is for each of the values that can be asked of it. */
const FLAGS: Record<string, string> = { online: 'true', offline: 'false', unknown: 'null', true: 'true', false: 'false' };

/** The columns a view has under another name than the field asked for. */
type Columns = Record<string, string>;
const SERVERS: Columns = { uuid: 'server_uuid' };
const BOTS_AND_RELAYS: Columns = { status: 'is_online' };

/** The fields that are such a column. */
const isFlag = (field: string): boolean => field === 'status' || field === 'info_page_available';

/**
 * One condition as a term of PostgREST's logic tree. A comparison with null is neither true nor false, so what has no
 * value is let through by name where a condition is one it meets: `not`, `lacks` and `nodata`.
 */
function term(condition: Condition, columns: Columns): string {
    const column = columns[condition.field] ?? condition.field;
    switch (condition.asked) {
        case 'is':
        case 'not': {
            const { field, asked, values } = condition;
            // both can be true of no row, or of any: nothing, and everything
            if (values.length === 0) return `${asked === 'is' ? 'and' : 'or'}(${column}.is.null,${column}.not.is.null)`;
            if (isFlag(field)) {
                return asked === 'is'
                    ? `or(${values.map(value => `${column}.is.${FLAGS[String(value)]}`)})`
                    : `and(${values.map(value => `${column}.not.is.${FLAGS[String(value)]}`)})`;
            }
            const list = `in.(${values.map(value => quoted(String(value)))})`;
            return asked === 'is' ? `${column}.${list}` : `or(${column}.is.null,${column}.not.${list})`;
        }
        case 'contains':
            return `${column}.${containing(condition.text)}`;
        case 'lacks':
            return `or(${column}.is.null,${column}.not.${containing(condition.text)})`;
        // the uptime is asked in whole percents as a list shows them, a half rounded up
        case 'min':
            return `${column}.gte.${(condition.percent - 0.5) / 100}`;
        case 'below':
            return `${column}.lt.${(condition.percent - 0.5) / 100}`;
        case 'nodata':
            return `${column}.is.null`;
        case 'hasdata':
            return `${column}.not.is.null`;
        case 'last':
        case 'older': {
            const since = new Date(Date.now() - Math.min(condition.days, MAX_DAYS) * DAY).toISOString();
            return `${column}.${condition.asked === 'last' ? 'gte' : 'lt'}.${quoted(since)}`;
        }
    }
}

/** What meets every condition of at least one group; everything, with no group or with one that asks nothing. */
function meeting(query: Query, groups: Groups<Condition>, columns: Columns): Query {
    if (groups.length === 0 || groups.some(group => group.length === 0)) return query;
    return query.or(groups.map(group => `and(${group.map(condition => term(condition, columns))})`).join(','));
}

// ---- Servers

interface StatusRow {
    uuid: string;
    server_uuid: string;
    status: boolean;
    created_at: string;
}

const parseServerCheck = (row: Row): ServerCheck => {
    const status = row as unknown as StatusRow;
    return {
        uuid: status.uuid,
        serverUuid: status.server_uuid,
        status: status.status,
        createdAt: new Date(status.created_at),
    };
};

const parseServer = (row: Row): Server => ({
    uuid: row.server_uuid as string,
    protocol: row.protocol as Protocol,
    host: row.host as string,
    port: row.port as number | null,
    identity: row.identity as string,
    status: row.status as boolean | null,
    country: (row.country as string | null) ?? '',
    infoPageAvailable: row.info_page_available as boolean,
    uptime7: row.uptime7 as number | null,
    uptime30: row.uptime30 as number | null,
    uptime90: row.uptime90 as number | null,
    lastCheck: date(row.last_check),
    createdAt: new Date(row.created_at as string),
    complaintsAddress: row.complaints_address as string | null,
});

export class Servers {
    constructor(private readonly client: SupabaseClient) {}

    list(groups: Groups<ServerCondition>, sort: Sort<ServersSortField>, page: Page): Promise<Result<PageOf<Server>>> {
        return attempt(() => readPage(
            () => this.client.from('v_server_summaries').select('*', { count: 'exact' }),
            q => sorted(meeting(q, groups, SERVERS), sort).order('server_uuid'),
            page,
            parseServer,
        ));
    }

    checks(serverUuids: string[], page: Page): Promise<Result<PageOf<ServerCheck>>> {
        return attempt(async () => {
            if (serverUuids.length === 0) return ok({ items: [], total: 0 });
            return readPage(
                () => this.client.from('server_statuses').select('*', { count: 'exact' }),
                q => q.in('server_uuid', serverUuids).order('created_at', { ascending: true }).order('uuid'),
                page,
                parseServerCheck,
            );
        });
    }

    countWithIdentity(identity: string, except: string): Promise<Result<number>> {
        return attempt(async () => {
            const { data: identityRow, error: identityError } = await this.client
                .from('server_identities')
                .select('uuid')
                .eq('identity', identity)
                .maybeSingle();
            if (identityError) return err(identityError.message);
            if (!identityRow) return ok(0);

            const { count, error } = await this.client
                .from('servers')
                .select('*', { count: 'exact', head: true })
                .eq('identity_uuid', identityRow.uuid)
                .neq('uuid', except);
            if (error) return err(error.message);
            return ok(count ?? 0);
        });
    }

    countries(page: Page): Promise<Result<PageOf<CountryCount>>> {
        return attempt(async () => {
            // one row for the servers online in a location and one for those offline: fewer than an answer's limit
            const { data, error } = await this.client
                .from('v_server_summaries')
                .select('country, status, servers:server_uuid.count()')
                .not('country', 'is', null)
                .not('status', 'is', null)
                .order('country');
            if (error) return err(error.message);

            const all = new Map<string, CountryCount>();
            for (const { country, status, servers } of data as unknown as { country: string; status: boolean; servers: number }[]) {
                const count = all.get(country) ?? { country, active: 0, inactive: 0 };
                all.set(country, { ...count, [status ? 'active' : 'inactive']: servers });
            }
            const [from, to] = rangeOf(page);
            return ok({ items: [...all.values()].slice(from, to + 1), total: all.size });
        });
    }
}

// ---- Bots

const parseBot = (row: Row): Bot => ({
    uuid: row.uuid as string,
    address: row.address as string,
    name: row.name as string,
    description: (row.description as string | null) ?? null,
    photo: (row.photo as string | null) ?? null,
    status: row.is_online as boolean | null,
    uptime7: row.uptime7 as number | null,
    uptime30: row.uptime30 as number | null,
    uptime90: row.uptime90 as number | null,
    lastCheck: date(row.last_check),
    createdAt: new Date(row.created_at as string),
});

export class Bots {
    constructor(private readonly client: SupabaseClient) {}

    list(groups: Groups<BotCondition>, text: string, page: Page): Promise<Result<PageOf<Bot>>> {
        return attempt(() => readPage(
            () => this.client.from('v_bot_summaries').select('*', { count: 'exact' }),
            q => sorted(meeting(text ? q.or(`name.${containing(text)},description.${containing(text)}`) : q, groups, BOTS_AND_RELAYS), { field: 'last_check', order: 'desc' }).order('name').order('uuid'),
            page,
            parseBot,
        ));
    }

    details(botUuid: string): Promise<Result<BotDetails | null>> {
        return attempt(async () => {
            const { data, error } = await this.client
                .from('bots')
                .select(`
                    uuid,
                    bot_greeting_messages!bot_greeting_messages_bot_uuid_fkey (*),
                    bot_profiles!bot_profiles_bot_uuid_fkey (
                        *,
                        bot_commands (*)
                    )
                `)
                .eq('uuid', botUuid)
                .maybeSingle();
            if (error) return err(error.message);
            if (!data) return ok(null);

            const bot = data as unknown as {
                uuid: string;
                bot_greeting_messages: { text?: string } | null;
                bot_profiles: { bot_commands?: { keyword: string; label: string }[] } | null;
            };
            return ok({
                botUuid: bot.uuid,
                greetingMessage: bot.bot_greeting_messages?.text,
                commands: (bot.bot_profiles?.bot_commands ?? []).map(({ keyword, label }) => ({ keyword, label })),
            });
        });
    }

    checks(botUuids: string[], page: Page): Promise<Result<PageOf<BotCheck>>> {
        return attempt(async () => {
            if (botUuids.length === 0) return ok({ items: [], total: 0 });
            return readPage(
                () => this.client.from('bot_statuses').select('*', { count: 'exact' }),
                q => q.in('bot_uuid', botUuids).order('created_at', { ascending: true }).order('uuid'),
                page,
                row => ({
                    uuid: row.uuid as string,
                    botUuid: row.bot_uuid as string,
                    status: row.is_online as boolean,
                    createdAt: new Date(row.created_at as string),
                }),
            );
        });
    }
}

// ---- Relays

const parseRelay = (row: Row): Relay => ({
    uuid: row.uuid as string,
    url: row.url as string,
    name: row.name as string,
    photo: (row.photo as string | null) ?? null,
    status: row.is_online as boolean | null,
    uptime7: row.uptime7 as number | null,
    uptime30: row.uptime30 as number | null,
    uptime90: row.uptime90 as number | null,
    lastCheck: date(row.last_check),
    createdAt: new Date(row.created_at as string),
});

export class Relays {
    constructor(private readonly client: SupabaseClient) {}

    list(groups: Groups<RelayCondition>, sort: Sort<RelaysSortField>, page: Page): Promise<Result<PageOf<Relay>>> {
        return attempt(() => readPage(
            () => this.client.from('v_relays_summaries').select('*', { count: 'exact' }),
            q => sorted(meeting(q, groups, BOTS_AND_RELAYS), sort).order('uuid'),
            page,
            parseRelay,
        ));
    }

    checks(relayUuids: string[], page: Page): Promise<Result<PageOf<RelayCheck>>> {
        return attempt(async () => {
            if (relayUuids.length === 0) return ok({ items: [], total: 0 });
            return readPage(
                () => this.client.from('relay_statuses').select('*', { count: 'exact' }),
                q => q.in('relay_uuid', relayUuids).order('created_at', { ascending: true }).order('uuid'),
                page,
                row => ({
                    uuid: row.uuid as string,
                    relayUuid: row.relay_uuid as string,
                    status: row.is_online as boolean,
                    createdAt: new Date(row.created_at as string),
                }),
            );
        });
    }
}
