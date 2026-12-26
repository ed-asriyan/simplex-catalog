-- What the website's lists ask for: the servers, the bots and the relays that meet a visitor's conditions, a row for
-- each, which the caller sorts and pages as it would a table's; and the servers online and offline per location.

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

-- The servers online and offline at their latest check, per location.
CREATE VIEW v_server_countries
WITH (security_invoker = ON) AS
SELECT
  latest_status.country,
  count(*) FILTER (WHERE latest_status.status) AS active,
  count(*) FILTER (WHERE NOT latest_status.status) AS inactive
FROM servers
  CROSS JOIN LATERAL (
    SELECT server_statuses.country, server_statuses.status
    FROM server_statuses
    WHERE server_statuses.server_uuid = servers.uuid
    ORDER BY server_statuses.created_at DESC
    LIMIT 1
  ) latest_status
GROUP BY latest_status.country;

GRANT SELECT ON v_server_countries TO anon, authenticated, service_role;

-- What the functions below share, in a schema PostgREST does not serve.
CREATE SCHEMA conditions;
GRANT USAGE ON SCHEMA conditions TO anon, authenticated, service_role;

-- One condition, as SQL over the columns of a list. `fields` gives each field of the list its `kind`, `of`, the
-- expression a row has it by, and, when it can be only some values, those: `values`. What the condition says reaches
-- the SQL as a quoted literal alone. A condition the list does not know is an error, not everything.
CREATE FUNCTION conditions.condition_sql(condition jsonb, fields jsonb) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  field jsonb := fields -> (condition ->> 'field');
  kind text := field ->> 'kind';
  value text := field ->> 'of';
  asked text := condition ->> 'asked';
  given text[];
  meets text;
BEGIN
  IF kind = 'one of' AND asked IN ('is', 'not') AND jsonb_typeof(condition -> 'values') = 'array' THEN
    given := ARRAY(SELECT jsonb_array_elements_text(condition -> 'values'));
    IF NOT field ? 'values' OR given <@ ARRAY(SELECT jsonb_array_elements_text(field -> 'values')) THEN
      meets := format('coalesce(%s = ANY (%L::text[]), false)', value, given);
      RETURN CASE asked WHEN 'is' THEN meets ELSE 'NOT ' || meets END;
    END IF;
  ELSIF kind = 'text' AND asked IN ('contains', 'lacks') AND jsonb_typeof(condition -> 'text') = 'string' THEN
    meets := format('coalesce(strpos(lower(%s), lower(%L)) > 0, false)', value, condition ->> 'text');
    RETURN CASE asked WHEN 'contains' THEN meets ELSE 'NOT ' || meets END;
  ELSIF kind = 'uptime' AND asked = 'nodata' THEN
    RETURN format('%s IS NULL', value);
  ELSIF kind = 'uptime' AND asked IN ('min', 'below') AND jsonb_typeof(condition -> 'percent') = 'number' THEN
    -- in whole percents, as the website shows it: a half is rounded up
    RETURN format('floor(%s * 100 + 0.5) %s %L::numeric', value, CASE asked WHEN 'min' THEN '>=' ELSE '<' END, condition ->> 'percent');
  ELSIF kind = 'time' AND asked IN ('last', 'older') AND jsonb_typeof(condition -> 'days') = 'number' THEN
    -- no more days than a timestamp can go back
    RETURN format('%s %s now()::timestamp - %L::integer * interval ''1 day''', value, CASE asked WHEN 'last' THEN '>=' ELSE '<' END,
      least((condition ->> 'days')::numeric, 1000000)::integer);
  END IF;
  RAISE EXCEPTION 'unknown condition: %', condition USING ERRCODE = 'invalid_parameter_value';
END
$$;

-- What the conditions let through, as SQL: every condition of at least one group, or, with no group, everything.
CREATE FUNCTION conditions.groups_sql(groups jsonb, fields jsonb) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(string_agg('(' || (
    SELECT coalesce(string_agg(conditions.condition_sql(condition, fields), ' AND '), 'true')
    FROM jsonb_array_elements(conditions_of_group) condition
  ) || ')', ' OR '), 'true')
  FROM jsonb_array_elements(groups) conditions_of_group
$$;

-- The fields the bots and the relays have alike, and the servers too, but for how a row has the status.
CREATE FUNCTION conditions.common_fields(online text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'uuid', '{"kind": "one of", "of": "uuid::text"}'::jsonb,
    'status', jsonb_build_object(
      'kind', 'one of',
      'of', format('CASE WHEN %1$s THEN ''online'' WHEN NOT %1$s THEN ''offline'' ELSE ''unknown'' END', online),
      'values', '["online", "offline", "unknown"]'::jsonb),
    'uptime7', '{"kind": "uptime", "of": "uptime7"}'::jsonb,
    'uptime30', '{"kind": "uptime", "of": "uptime30"}'::jsonb,
    'uptime90', '{"kind": "uptime", "of": "uptime90"}'::jsonb,
    'last_check', '{"kind": "time", "of": "last_check"}'::jsonb,
    'created_at', '{"kind": "time", "of": "created_at"}'::jsonb
  )
$$;

-- They run with the caller's rights, so the policies hold in them.

CREATE FUNCTION find_servers(groups jsonb)
RETURNS TABLE (
  uuid uuid, protocol text, host text, identity text, status boolean, country text, info_page_available boolean,
  uptime7 double precision, uptime30 double precision, uptime90 double precision,
  last_check timestamp, created_at timestamp, complaints_address text
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  RETURN QUERY EXECUTE '
    SELECT * FROM (
      SELECT
        servers.uuid,
        CASE servers.protocol WHEN 1 THEN ''smp'' WHEN 2 THEN ''xftp'' END AS protocol,
        server_hosts.host,
        server_identities.identity,
        latest_status.status,
        latest_status.country,
        latest_status.info_page_available,
        summaries.uptime7,
        summaries.uptime30,
        summaries.uptime90,
        latest_status.created_at AS last_check,
        servers.created_at,
        servers.complaints_address
      FROM public.v_server_summaries summaries
        JOIN public.servers ON servers.uuid = summaries.server_uuid
        JOIN public.server_hosts ON server_hosts.uuid = servers.host_uuid
        JOIN public.server_identities ON server_identities.uuid = servers.identity_uuid
        LEFT JOIN public.server_statuses latest_status ON latest_status.uuid = summaries.last_server_status_uuid
    ) found
    WHERE ' || conditions.groups_sql(groups, conditions.common_fields('status') || '{
      "protocol": {"kind": "one of", "of": "protocol", "values": ["smp", "xftp"]},
      "host": {"kind": "text", "of": "host"},
      "identity": {"kind": "text", "of": "identity"},
      "country": {"kind": "one of", "of": "country"},
      "info_page_available": {"kind": "one of", "of": "coalesce(info_page_available, false)::text", "values": ["true", "false"]}
    }');
END
$$;

CREATE FUNCTION find_bots(groups jsonb, text text)
RETURNS TABLE (
  uuid uuid, address text, name text, description text, photo text, is_online boolean,
  uptime7 double precision, uptime30 double precision, uptime90 double precision,
  last_check timestamp, created_at timestamp
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  RETURN QUERY EXECUTE '
    SELECT uuid, address, name, description, photo, is_online, uptime7, uptime30, uptime90, last_check, created_at
    FROM public.v_bot_summaries
    WHERE (strpos(lower(name), lower($1)) > 0 OR strpos(lower(description), lower($1)) > 0)
      AND (' || conditions.groups_sql(groups, conditions.common_fields('is_online')) || ')'
    USING text;
END
$$;

CREATE FUNCTION find_relays(groups jsonb)
RETURNS TABLE (
  uuid uuid, url text, name text, photo text, is_online boolean,
  uptime7 double precision, uptime30 double precision, uptime90 double precision,
  last_check timestamp, created_at timestamp
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  RETURN QUERY EXECUTE '
    SELECT uuid, url, name, photo, is_online, uptime7, uptime30, uptime90, last_check, created_at
    FROM public.v_relays_summaries
    WHERE ' || conditions.groups_sql(groups, conditions.common_fields('is_online') || '{
      "name": {"kind": "text", "of": "name"},
      "url": {"kind": "text", "of": "url"}
    }');
END
$$;

GRANT EXECUTE ON FUNCTION find_servers(jsonb), find_bots(jsonb, text), find_relays(jsonb) TO anon, authenticated, service_role;
