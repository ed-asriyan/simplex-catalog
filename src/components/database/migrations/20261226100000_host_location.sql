-- The location of a server and whether it has an info page are its host's, as the latest check of a server on it found
-- them; a check keeps its status alone.
ALTER TABLE server_hosts
  ADD COLUMN country TEXT,
  ADD COLUMN info_page_available BOOLEAN NOT NULL DEFAULT false;

UPDATE server_hosts SET country = latest.country, info_page_available = latest.info_page_available
FROM (
  SELECT DISTINCT ON (servers.host_uuid) servers.host_uuid, server_statuses.country, server_statuses.info_page_available
  FROM server_statuses
    JOIN servers ON servers.uuid = server_statuses.server_uuid
  ORDER BY servers.host_uuid, server_statuses.created_at DESC
) latest
WHERE latest.host_uuid = server_hosts.uuid;

ALTER TABLE server_statuses
  DROP COLUMN country,
  DROP COLUMN info_page_available;

-- The servers' summaries: with what a server is, its host and its latest check, so that a list of them is narrowed and
-- sorted by any of it.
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
  server_hosts.info_page_available
FROM summaries
  JOIN servers ON servers.uuid = summaries.server_uuid
  JOIN server_hosts ON server_hosts.uuid = summaries.server_host_uuid
  JOIN server_identities ON server_identities.uuid = summaries.server_identity_uuid;

-- The bots' and the relays' summaries. An uptime over a period with no check is null: "no data" is not the same as
-- "always down".

CREATE OR REPLACE VIEW v_bot_summaries
WITH (security_invoker = ON) AS
WITH
  latest_status AS (
    SELECT DISTINCT ON (bot_uuid) bot_uuid, is_online, created_at
    FROM bot_statuses
    ORDER BY bot_uuid, created_at DESC
  ),
  uptime AS (
    SELECT
      bot_uuid,
      count(*) FILTER (WHERE is_online AND created_at >= now() - '7 days'::interval)::double precision
        / nullif(count(*) FILTER (WHERE created_at >= now() - '7 days'::interval), 0) AS uptime7,
      count(*) FILTER (WHERE is_online AND created_at >= now() - '30 days'::interval)::double precision
        / nullif(count(*) FILTER (WHERE created_at >= now() - '30 days'::interval), 0) AS uptime30,
      count(*) FILTER (WHERE is_online)::double precision / nullif(count(*), 0) AS uptime90
    FROM bot_statuses
    WHERE created_at >= now() - '90 days'::interval
    GROUP BY bot_uuid
  )
SELECT
  bots.uuid,
  bots.address,
  bots.created_at,
  bot_profiles.photo,
  bot_profiles.name,
  bot_profiles.description,
  latest_status.is_online,
  latest_status.created_at AS last_check,
  uptime.uptime7,
  uptime.uptime30,
  uptime.uptime90
FROM bots
  JOIN bot_profiles ON bot_profiles.bot_uuid = bots.uuid
  LEFT JOIN latest_status ON latest_status.bot_uuid = bots.uuid
  LEFT JOIN uptime ON uptime.bot_uuid = bots.uuid
WHERE bots.approved IS TRUE;

CREATE OR REPLACE VIEW v_relays_summaries
WITH (security_invoker = ON) AS
WITH
  latest_status AS (
    SELECT DISTINCT ON (relay_uuid) relay_uuid, is_online, created_at
    FROM relay_statuses
    ORDER BY relay_uuid, created_at DESC
  ),
  uptime AS (
    SELECT
      relay_uuid,
      count(*) FILTER (WHERE is_online AND created_at >= now() - '7 days'::interval)::double precision
        / nullif(count(*) FILTER (WHERE created_at >= now() - '7 days'::interval), 0) AS uptime7,
      count(*) FILTER (WHERE is_online AND created_at >= now() - '30 days'::interval)::double precision
        / nullif(count(*) FILTER (WHERE created_at >= now() - '30 days'::interval), 0) AS uptime30,
      count(*) FILTER (WHERE is_online)::double precision / nullif(count(*), 0) AS uptime90
    FROM relay_statuses
    WHERE created_at >= now() - '90 days'::interval
    GROUP BY relay_uuid
  )
SELECT
  relays.uuid,
  relays.url,
  relays.created_at,
  relay_profiles.photo,
  relay_profiles.name,
  latest_status.is_online,
  latest_status.created_at AS last_check,
  uptime.uptime7,
  uptime.uptime30,
  uptime.uptime90
FROM relays
  JOIN relay_profiles ON relay_profiles.relay_uuid = relays.uuid
  LEFT JOIN latest_status ON latest_status.relay_uuid = relays.uuid
  LEFT JOIN uptime ON uptime.relay_uuid = relays.uuid;
