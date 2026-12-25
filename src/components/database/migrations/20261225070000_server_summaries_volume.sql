-- v_server_summaries on the checks the catalog holds: every request of the website is answered within the 3 seconds
-- `anon` has, whatever it searches for.

-- The latest check that found a server answering, for its address for complaints: without it, a server never found
-- answering has its every check read.
CREATE INDEX idx_server_statuses_answering
    ON server_statuses (server_uuid, created_at DESC) INCLUDE (complaints_address) WHERE status;

-- The same rows as before; only how they are computed differs.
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
  -- last status before the window, so hours at the start of the window inherit a real value
  -- looked up server by server, as only one check of each is wanted of all those before the window
  seed AS (
    SELECT
      servers.uuid AS server_uuid,
      date_trunc('hour', before_window.created_at) AS bucket,
      before_window.status
    FROM servers
      CROSS JOIN bounds
      CROSS JOIN LATERAL (
        SELECT server_statuses.created_at, server_statuses.status
        FROM server_statuses
        WHERE server_statuses.server_uuid = servers.uuid
          AND server_statuses.created_at < bounds.start_90
        ORDER BY server_statuses.created_at DESC
        LIMIT 1
      ) before_window
  ),
  -- each observation holds until the next one, so an empty hour inherits the previous hour's status
  spans AS (
    SELECT
      hourly.server_uuid,
      hourly.bucket AS from_hour,
      COALESCE(
        lead(hourly.bucket) OVER (PARTITION BY hourly.server_uuid ORDER BY hourly.bucket),
        bounds.window_end
      ) AS to_hour,
      hourly.status
    FROM (
      SELECT server_uuid, bucket, status FROM observed
      UNION ALL
      SELECT server_uuid, bucket, status FROM seed
    ) hourly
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
      -- NULL (not 0) WHEN the server has no status rows at all — "no data" is not the same AS "always down"
      uptime.uptime7,
      uptime.uptime30,
      uptime.uptime90,
      complaints.complaints_address
    FROM servers
      LEFT JOIN lateral (
        SELECT server_statuses.uuid
        FROM server_statuses
        WHERE server_statuses.server_uuid = servers.uuid
        ORDER BY server_statuses.created_at DESC
        LIMIT 1
      ) latest_status ON true
      -- the address the latest check that found the server answering read (US-B56, US-B56b, US-B56c)
      LEFT JOIN lateral (
        SELECT server_statuses.complaints_address
        FROM server_statuses
        WHERE server_statuses.server_uuid = servers.uuid
          AND server_statuses.status
        ORDER BY server_statuses.created_at DESC
        LIMIT 1
      ) complaints ON true
      LEFT JOIN uptime ON servers.uuid = uptime.server_uuid
  )
SELECT
  server_uuid,
  server_host_uuid,
  server_identity_uuid,
  last_server_status_uuid,
  uptime7,
  uptime30,
  uptime90,
  complaints_address
FROM summaries;
