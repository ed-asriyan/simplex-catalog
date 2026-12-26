-- What the website's lists ask for: the servers, the bots and the relays that meet a visitor's conditions, a row for
-- each, which the caller sorts and pages as it would a table's; and the servers online and offline per location.

-- STUB: finds nothing.
CREATE FUNCTION find_servers(groups jsonb)
RETURNS TABLE (
    uuid uuid, protocol text, host text, identity text, status boolean, country text, info_page_available boolean,
    uptime7 double precision, uptime30 double precision, uptime90 double precision,
    last_check timestamp, created_at timestamp, complaints_address text
)
LANGUAGE sql STABLE AS $$
    SELECT NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::boolean, NULL::text, NULL::boolean,
        NULL::double precision, NULL::double precision, NULL::double precision, NULL::timestamp, NULL::timestamp, NULL::text
    WHERE false
$$;

-- STUB: finds nothing.
CREATE FUNCTION find_bots(groups jsonb, text text)
RETURNS TABLE (
    uuid uuid, address text, name text, description text, photo text, is_online boolean,
    uptime7 double precision, uptime30 double precision, uptime90 double precision,
    last_check timestamp, created_at timestamp
)
LANGUAGE sql STABLE AS $$
    SELECT NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text, NULL::boolean,
        NULL::double precision, NULL::double precision, NULL::double precision, NULL::timestamp, NULL::timestamp
    WHERE false
$$;

-- STUB: finds nothing.
CREATE FUNCTION find_relays(groups jsonb)
RETURNS TABLE (
    uuid uuid, url text, name text, photo text, is_online boolean,
    uptime7 double precision, uptime30 double precision, uptime90 double precision,
    last_check timestamp, created_at timestamp
)
LANGUAGE sql STABLE AS $$
    SELECT NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::boolean,
        NULL::double precision, NULL::double precision, NULL::double precision, NULL::timestamp, NULL::timestamp
    WHERE false
$$;

GRANT EXECUTE ON FUNCTION find_servers(jsonb), find_bots(jsonb, text), find_relays(jsonb) TO anon, authenticated, service_role;

-- STUB: counts nothing.
CREATE VIEW v_server_countries WITH (security_invoker = ON) AS
    SELECT NULL::text AS country, NULL::bigint AS active, NULL::bigint AS inactive WHERE false;

GRANT SELECT ON v_server_countries TO anon, authenticated, service_role;
