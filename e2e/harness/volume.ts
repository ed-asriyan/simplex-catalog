// As many servers and checks as the catalog holds in production, written straight to the database: a validator
// would take months to make them. They are of the tests that ask for them alone, and are taken away after: a
// validator checks every server the database holds, and the other tests count them.
import { execFileSync } from 'node:child_process';
import { SUPABASE_PROJECT } from './stack';

/** Runs `script` on the stack's database, as the database's owner: no other role may delete a check. */
function sql(script: string) {
  execFileSync('docker', ['exec', '-i', `supabase_db_${SUPABASE_PROJECT}`, 'psql', '-U', 'postgres', '-d', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1'], {
    input: script,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

/** The servers of the volume, and how many of them have `searched` in their host and in their identity. */
export const VOLUME = { servers: 900, searched: 600 };

const EMPTY = `
  delete from server_statuses where server_uuid in (select s.uuid from servers s join server_hosts h on h.uuid = s.host_uuid where h.host like 'volume-%');
  delete from servers where host_uuid in (select uuid from server_hosts where host like 'volume-%');
  delete from server_hosts where host like 'volume-%';
  delete from server_identities where identity like 'volume-%';
`;

/**
 * Fills the database: 900 servers, two of five answering, and 410 checks of each, 27 hours apart, a run at a time as
 * a validator writes them. The hosts and identities searched for are named last, so Postgres's statistics do not
 * know them: it expects a search to find one server, as it does in production, and plans the query for that.
 */
export function fillVolume() {
  sql(`
    ${EMPTY}
    insert into server_hosts (host) select 'volume-' || n || '.test' from generate_series(1, ${VOLUME.servers}) n;
    insert into server_identities (identity) select 'volume-' || n from generate_series(1, ${VOLUME.servers}) n;
    insert into servers (protocol, host_uuid, identity_uuid)
      select 1, h.uuid, i.uuid from server_hosts h join server_identities i on h.host = i.identity || '.test' where h.host like 'volume-%';
    insert into server_statuses (server_uuid, status, country, info_page_available, created_at)
      select v.uuid, v.n % 5 < 2 and run % 10 > 0, 'DE', false, now()::timestamp - run * interval '27 hours'
      from generate_series(410, 1, -1) run
        cross join (select s.uuid, row_number() over (order by h.host) as n from servers s join server_hosts h on h.uuid = s.host_uuid where h.host like 'volume-%') v;
    analyze server_hosts, server_identities, servers, server_statuses;
    update server_identities set identity = 'volume-searched-' || identity
      where identity in (select 'volume-' || n from generate_series(1, ${VOLUME.searched}) n);
    update server_hosts set host = 'volume-searched-' || host
      where host in (select 'volume-' || n || '.test' from generate_series(1, ${VOLUME.searched}) n);
  `);
}

/** Takes away what `fillVolume` wrote. */
export function emptyVolume() {
  sql(`${EMPTY} analyze server_hosts, server_identities, servers, server_statuses;`);
}
