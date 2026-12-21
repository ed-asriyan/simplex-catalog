// The half of the glue to the database that is in this function: `submissions`' outbound port, each function
// one request of the project's client, or two where a row is found before it is inserted, with the secret
// key. None throws: the database's error, and anything thrown behind it, is the message of an error `Result`,
// and is logged with the database's code, details and hint. A duplicate bot or relay (Postgres 23505) is
// stored already, which is no error. The same file is in every function.

import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import type { Outbound, Protocol, Result } from '../../../components/submissions/ports/ports.ts';

/** The client of the project, with the secret key: it passes by the policies. */
export const secretClient = (): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

type DatabaseError = { message: string; code?: string; details?: string; hint?: string };

/** The error `Result` of what the database answered with, its message as it is. */
const failed = (table: string, error: DatabaseError): { ok: false; error: string } => {
  console.error(`[${table}] ${error.message}`, { code: error.code, details: error.details, hint: error.hint });
  return { ok: false, error: error.message };
};

/** What the request gives, or the error `Result` of what it threw. */
const attempt = async <T>(table: string, run: () => Promise<Result<T>>): Promise<Result<T>> => {
  try {
    return await run();
  } catch (thrown) {
    return failed(table, { message: thrown instanceof Error ? thrown.message : String(thrown) });
  }
};

const done: Result<void> = { ok: true, value: undefined };

export class Database implements Outbound {
  constructor(private readonly db: SupabaseClient) {}

  identity(fingerprint: string): Promise<Result<string>> {
    return attempt('server_identities', async () => {
      const found = await this.db.from('server_identities').select('uuid').eq('identity', fingerprint).maybeSingle();
      if (found.error) return failed('server_identities', found.error);
      if (found.data?.uuid) return { ok: true, value: found.data.uuid as string };

      const made = await this.db.from('server_identities').insert({ identity: fingerprint }).select('uuid').single();
      return made.error ? failed('server_identities', made.error) : { ok: true, value: made.data.uuid as string };
    });
  }

  host(host: string): Promise<Result<string>> {
    return attempt('server_hosts', async () => {
      const found = await this.db.from('server_hosts').select('uuid').eq('host', host).maybeSingle();
      if (found.error) return failed('server_hosts', found.error);
      if (found.data?.uuid) return { ok: true, value: found.data.uuid as string };

      const made = await this.db.from('server_hosts').insert({ host }).select('uuid').single();
      return made.error ? failed('server_hosts', made.error) : { ok: true, value: made.data.uuid as string };
    });
  }

  server(protocol: Protocol, hostId: string, identityId: string): Promise<Result<void>> {
    return attempt('servers', async () => {
      const found = await this.db.from('servers').select('uuid').eq('protocol', protocol).eq('host_uuid', hostId)
        .eq('identity_uuid', identityId).maybeSingle();
      if (found.error) return failed('servers', found.error);
      if (found.data?.uuid) return done;

      const { error } = await this.db.from('servers').insert({
        protocol,
        host_uuid: hostId,
        identity_uuid: identityId,
      });
      return error ? failed('servers', error) : done;
    });
  }

  insertBot(address: string): Promise<Result<void>> {
    return attempt('bots', async () => {
      const { error } = await this.db.from('bots').insert({ address });
      return error && error.code !== '23505' ? failed('bots', error) : done;
    });
  }

  insertRelay(url: string): Promise<Result<void>> {
    return attempt('relays', async () => {
      const { error } = await this.db.from('relays').insert({ url });
      return error && error.code !== '23505' ? failed('relays', error) : done;
    });
  }
}
