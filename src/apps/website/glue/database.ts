// The network half of the website's glue to the database: the catalog as the database has it, read through
// supabase-js with the public key, from the functions, views and tables the policies let `anon` use. Every list is
// read a page at a time, with `range` and an exact count, so the backend's limit on the rows of one answer never cuts
// a list short where nobody sees it; a page past the last one is no error, but no rows and the count. What the lists
// of servers, bots and relays are narrowed by is the body of a POST: an address has no room for the ids of the servers
// a visitor labelled.

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
    Bot, BotCheck, BotCondition, BotDetails, CountryCount, Groups, Page, PageOf, Protocol, Relay, RelayCheck,
    RelayCondition, RelaysSortField, Result, Server, ServerCheck, ServerCondition, ServersSortField, Sort,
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

// ---- Servers

interface StatusRow {
    uuid: string;
    server_uuid: string;
    status: boolean;
    country: string | null;
    info_page_available: boolean;
    created_at: string;
}

const parseServerCheck = (row: Row): ServerCheck => {
    const status = row as unknown as StatusRow;
    return {
        uuid: status.uuid,
        serverUuid: status.server_uuid,
        status: status.status,
        country: status.country ?? '',
        infoPageAvailable: status.info_page_available,
        createdAt: new Date(status.created_at),
    };
};

const parseServer = (row: Row): Server => ({
    uuid: row.uuid as string,
    protocol: row.protocol as Protocol,
    host: row.host as string,
    identity: row.identity as string,
    status: row.status as boolean | null,
    country: (row.country as string | null) ?? '',
    infoPageAvailable: (row.info_page_available as boolean | null) ?? false,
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
            () => this.client.rpc('find_servers', { groups }, { count: 'exact' }),
            q => sorted(q, sort).order('uuid'),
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
        return attempt(() => readPage(
            () => this.client.from('v_server_countries').select('country, active, inactive', { count: 'exact' }),
            q => q.order('country'),
            page,
            row => ({ country: row.country as string, active: row.active as number, inactive: row.inactive as number }),
        ));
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
            () => this.client.rpc('find_bots', { groups, text }, { count: 'exact' }),
            q => sorted(q, { field: 'last_check', order: 'desc' }).order('name').order('uuid'),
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
            () => this.client.rpc('find_relays', { groups }, { count: 'exact' }),
            q => sorted(q, sort).order('uuid'),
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
