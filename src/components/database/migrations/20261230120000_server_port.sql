-- A server's port is its own, apart from its host, null for its protocol's default (US-B44, US-B46), and so is
-- whether it has an info page, asked at that port (US-B50). A host is a name or an address without a port. A host
-- stored as `name:port` or `[ipv6]:port` gives that port to its servers and becomes one with the hosts of its name,
-- and the servers that are then the same are merged into the oldest of them, whose id stays.

ALTER TABLE servers
  ADD COLUMN port INTEGER,
  ADD COLUMN info_page_available BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN servers.port IS 'The port, null for the protocol''s default (SMP 5223, XFTP 443).';
COMMENT ON COLUMN servers.info_page_available IS 'Whether the latest check of the server found an info page.';
COMMENT ON COLUMN server_hosts.host IS 'The host: a domain or an IP address (IPv6 in brackets), without a port.';

UPDATE servers SET info_page_available = true
FROM server_hosts
WHERE server_hosts.uuid = servers.host_uuid AND server_hosts.info_page_available;

-- Each host's name and port, and the host that stays of those of its name: the one already written without a port,
-- else the oldest. A colon is a port's only after a bracketed address or in a host with no other colon; a number
-- that is no port stays part of the host.
CREATE TEMPORARY TABLE host_merge AS
SELECT uuid, name, port,
  first_value(uuid) OVER (PARTITION BY name ORDER BY port IS NOT NULL, created_at, uuid) AS kept
FROM (
  SELECT server_hosts.uuid, server_hosts.created_at,
    CASE WHEN written.parts[2]::INTEGER <= 65535 THEN written.parts[1] ELSE server_hosts.host END AS name,
    CASE WHEN written.parts[2]::INTEGER <= 65535 THEN written.parts[2]::INTEGER END AS port
  FROM server_hosts
    CROSS JOIN LATERAL (
      SELECT regexp_match(server_hosts.host, '^(\[[^\]]*\]|[^:\[\]]+):([0-9]{1,5})$') AS parts
    ) written
) hosts;

-- The host that stays takes the location of the one of its name whose servers were checked last.
UPDATE server_hosts SET country = found.country
FROM (
  SELECT DISTINCT ON (host_merge.kept) host_merge.kept, server_hosts.country
  FROM host_merge
    JOIN server_hosts ON server_hosts.uuid = host_merge.uuid
    LEFT JOIN servers ON servers.host_uuid = server_hosts.uuid
    LEFT JOIN server_statuses ON server_statuses.server_uuid = servers.uuid
  WHERE server_hosts.country <> ''
  ORDER BY host_merge.kept, server_statuses.created_at DESC NULLS LAST, server_hosts.uuid
) found
WHERE server_hosts.uuid = found.kept;

ALTER TABLE servers DROP CONSTRAINT unique_host_identity;

UPDATE servers SET
  host_uuid = host_merge.kept,
  port = CASE
    WHEN (servers.protocol = 1 AND host_merge.port = 5223) OR (servers.protocol = 2 AND host_merge.port = 443) THEN NULL
    ELSE host_merge.port
  END
FROM host_merge
WHERE host_merge.uuid = servers.host_uuid;

-- The servers that are the same, the oldest first (`rank` 1), which is the one that stays.
CREATE TEMPORARY TABLE server_merge AS
SELECT uuid, first_value(uuid) OVER same AS kept, row_number() OVER same AS rank
FROM servers
WINDOW same AS (PARTITION BY protocol, host_uuid, identity_uuid, port ORDER BY created_at, uuid);

-- What the one that stays lacks and another of them has.
UPDATE servers SET
  complaints_address = COALESCE(servers.complaints_address, others.complaints_address),
  info_page_available = servers.info_page_available OR others.info_page_available
FROM (
  SELECT server_merge.kept,
    (array_agg(servers.complaints_address ORDER BY server_merge.rank)
      FILTER (WHERE servers.complaints_address IS NOT NULL))[1] AS complaints_address,
    bool_or(servers.info_page_available) AS info_page_available
  FROM server_merge
    JOIN servers ON servers.uuid = server_merge.uuid
  GROUP BY server_merge.kept
  HAVING count(*) > 1
) others
WHERE servers.uuid = others.kept;

-- A server that stays and has no check takes those of the oldest of the others that has any: one history, never two
-- interleaved. The checks of the others go with them.
UPDATE server_statuses SET server_uuid = history.kept
FROM (
  SELECT DISTINCT ON (server_merge.kept) server_merge.kept, server_merge.uuid
  FROM server_merge
  WHERE server_merge.rank > 1
    AND EXISTS (SELECT 1 FROM server_statuses WHERE server_statuses.server_uuid = server_merge.uuid)
    AND NOT EXISTS (SELECT 1 FROM server_statuses WHERE server_statuses.server_uuid = server_merge.kept)
  ORDER BY server_merge.kept, server_merge.rank
) history
WHERE server_statuses.server_uuid = history.uuid;

DELETE FROM servers USING server_merge WHERE servers.uuid = server_merge.uuid AND server_merge.rank > 1;

-- No server is on the other hosts of a name now; with them gone, the name is free for the one that stays.
DELETE FROM server_hosts USING host_merge WHERE server_hosts.uuid = host_merge.uuid AND host_merge.uuid <> host_merge.kept;
UPDATE server_hosts SET host = host_merge.name
FROM host_merge
WHERE server_hosts.uuid = host_merge.uuid AND server_hosts.host <> host_merge.name;

DROP TABLE server_merge;
DROP TABLE host_merge;

ALTER TABLE servers ADD CONSTRAINT unique_server UNIQUE NULLS NOT DISTINCT (protocol, host_uuid, identity_uuid, port);

-- The servers' summaries, with the port and the info page of the server. The port is added at the end, as
-- CREATE OR REPLACE VIEW needs, which keeps the grants on the view.
CREATE OR REPLACE VIEW v_server_summaries
WITH (security_invoker = ON) AS
WITH
  -- created_at is timestamp without time zone, so bounds are built in that same naive space
  bounds AS (
    SELECT
      date_trunc('hour', now()::timestamp) + '1 hour'::interval AS window_end,
      date_trunc('hour', now()::timestamp) - '7 days'::interval AS start_7,
      date_trunc('hour', now()::timestamp) - '30 days'::interval AS start_30,
      date_trunc('hour', now()::timestamp) - '90 days'::interval AS start_90
  ),
  -- one row per hour that has checks, carrying the last check of that hour
  observed AS (
    SELECT DISTINCT ON (server_statuses.server_uuid, date_trunc('hour', server_statuses.created_at))
      server_statuses.server_uuid,
      date_trunc('hour', server_statuses.created_at) AS bucket,
      server_statuses.status
    FROM server_statuses, bounds
    WHERE server_statuses.created_at >= bounds.start_90
    ORDER BY
      server_statuses.server_uuid,
      date_trunc('hour', server_statuses.created_at),
      server_statuses.created_at DESC
  ),
  -- each observation holds until the next one, so an empty hour inherits the previous hour's status
  spans AS (
    SELECT
      observed.server_uuid,
      observed.bucket AS from_hour,
      COALESCE(
        lead(observed.bucket) OVER (PARTITION BY observed.server_uuid ORDER BY observed.bucket),
        bounds.window_end
      ) AS to_hour,
      observed.status
    FROM observed
      CROSS JOIN bounds
  ),
  -- how many whole hours of each window a span covers, once clipped to that window
  covered AS (
    SELECT
      spans.server_uuid,
      spans.status,
      GREATEST(0, EXTRACT(epoch FROM LEAST(spans.to_hour, bounds.window_end) - GREATEST(spans.from_hour, bounds.start_7)) / 3600) AS hours_7,
      GREATEST(0, EXTRACT(epoch FROM LEAST(spans.to_hour, bounds.window_end) - GREATEST(spans.from_hour, bounds.start_30)) / 3600) AS hours_30,
      GREATEST(0, EXTRACT(epoch FROM LEAST(spans.to_hour, bounds.window_end) - GREATEST(spans.from_hour, bounds.start_90)) / 3600) AS hours_90
    FROM spans, bounds
  ),
  uptime AS (
    SELECT
      covered.server_uuid,
      -- COALESCE keeps a server that was never up at 0 rather than NULL; only an empty denominator means "no data"
      (COALESCE(sum(covered.hours_7) FILTER (WHERE covered.status), 0) / nullif(sum(covered.hours_7), 0))::double precision AS uptime7,
      (COALESCE(sum(covered.hours_30) FILTER (WHERE covered.status), 0) / nullif(sum(covered.hours_30), 0))::double precision AS uptime30,
      (COALESCE(sum(covered.hours_90) FILTER (WHERE covered.status), 0) / nullif(sum(covered.hours_90), 0))::double precision AS uptime90
    FROM covered
    GROUP BY covered.server_uuid
  ),
  -- MATERIALIZED: computed once for a request. Postgres expects a search by host to find one server and reads the
  -- view again for each it finds, which would compute it as many times.
  summaries AS MATERIALIZED (
    SELECT
      servers.uuid AS server_uuid,
      servers.host_uuid AS server_host_uuid,
      servers.identity_uuid AS server_identity_uuid,
      latest_status.uuid AS last_server_status_uuid,
      latest_status.status,
      latest_status.created_at AS last_check,
      -- NULL (not 0) when the server has no check in the last 90 days: "no data" is not the same as "always down"
      uptime.uptime7,
      uptime.uptime30,
      uptime.uptime90
    FROM servers
      LEFT JOIN lateral (
        SELECT server_statuses.uuid, server_statuses.status, server_statuses.created_at
        FROM server_statuses
        WHERE server_statuses.server_uuid = servers.uuid
        ORDER BY server_statuses.created_at DESC
        LIMIT 1
      ) latest_status ON true
      LEFT JOIN uptime ON servers.uuid = uptime.server_uuid
  )
SELECT
  summaries.server_uuid,
  summaries.server_host_uuid,
  summaries.server_identity_uuid,
  summaries.last_server_status_uuid,
  summaries.uptime7,
  summaries.uptime30,
  summaries.uptime90,
  summaries.status,
  summaries.last_check,
  CASE servers.protocol WHEN 1 THEN 'smp' WHEN 2 THEN 'xftp' END AS protocol,
  servers.created_at,
  servers.complaints_address,
  server_identities.identity,
  server_hosts.host,
  server_hosts.country,
  servers.info_page_available,
  servers.port
FROM summaries
  JOIN servers ON servers.uuid = summaries.server_uuid
  JOIN server_hosts ON server_hosts.uuid = summaries.server_host_uuid
  JOIN server_identities ON server_identities.uuid = summaries.server_identity_uuid;

-- An info page is of a server, not of its host.
ALTER TABLE server_hosts DROP COLUMN info_page_available;
