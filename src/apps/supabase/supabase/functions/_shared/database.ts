// The half of the glue to the database that is in the functions: `submissions`' outbound port, each function
// one request of the project's client, with the secret key; `server` is two, as the key of `servers` has no
// protocol: an insert that ignored a duplicate would take a server of the other protocol for this one. What is
// stored already is no error, as the unique keys of the tables tell. None throws: the database's error, and
// anything thrown behind it, is the message of an error `Result`, and is logged with the database's code,
// details and hint.

import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import type { Outbound, Protocol, Result } from '../../../../../components/submissions/ports/ports.ts';

/** The client of the project, with the secret key: it passes by the policies. */
export const secretClient = (): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

type DatabaseError = { message: string; code?: string; details?: string; hint?: string };

/** What the database answered a request with, or the error `Result` of its error or of what was thrown. */
const answered = async <T>(
  table: string,
  request: PromiseLike<{ data: T; error: null } | { data: unknown; error: DatabaseError }>,
): Promise<Result<T>> => {
  const failed = (error: DatabaseError): Result<T> => {
    console.error(`[${table}] ${error.message}`, { code: error.code, details: error.details, hint: error.hint });
    return { ok: false, error: error.message };
  };
  try {
    const { data, error } = await request;
    return error ? failed(error) : { ok: true, value: data as T };
  } catch (thrown) {
    return failed({ message: thrown instanceof Error ? thrown.message : String(thrown) });
  }
};

const uuidOf = (row: Result<{ uuid: string }>): Result<string> => row.ok ? { ok: true, value: row.value.uuid } : row;
const done = (stored: Result<unknown>): Result<void> => stored.ok ? { ok: true, value: undefined } : stored;

export class Database implements Outbound {
  constructor(private readonly db: SupabaseClient) {}

  async identity(identity: string): Promise<Result<string>> {
    return uuidOf(await answered<{ uuid: string }>('server_identities',
      this.db.from('server_identities').upsert({ identity }, { onConflict: 'identity' }).select('uuid').single()));
  }

  async host(host: string): Promise<Result<string>> {
    return uuidOf(await answered<{ uuid: string }>('server_hosts',
      this.db.from('server_hosts').upsert({ host }, { onConflict: 'host' }).select('uuid').single()));
  }

  async server(protocol: Protocol, hostId: string, identityId: string): Promise<Result<void>> {
    const row = { protocol, host_uuid: hostId, identity_uuid: identityId };
    const found = await answered('servers', this.db.from('servers').select('uuid').match(row).maybeSingle());
    if (!found.ok || found.value) return done(found);
    return done(await answered('servers', this.db.from('servers').insert(row)));
  }

  async insertBot(address: string): Promise<Result<void>> {
    return done(await answered('bots',
      this.db.from('bots').upsert({ address }, { onConflict: 'address', ignoreDuplicates: true })));
  }

  async insertRelay(url: string): Promise<Result<void>> {
    return done(await answered('relays',
      this.db.from('relays').upsert({ url }, { onConflict: 'url', ignoreDuplicates: true })));
  }
}
