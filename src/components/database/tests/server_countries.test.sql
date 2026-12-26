-- US-B1, US-B2, US-B3, US-B4, US-B16: v_server_countries, the servers found online at their latest check and those
-- found offline, in each location. The locations are ones no other server of the database is in.
begin;
select plan(7);

insert into server_hosts (uuid, host)
  select ('a1000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid, 'countries-' || n || '.test' from generate_series(1, 6) n;
insert into server_identities (uuid, identity)
  select ('a2000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid, 'countries-identity-' || n from generate_series(1, 6) n;
insert into servers (uuid, protocol, host_uuid, identity_uuid)
  select ('a3000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid, 1,
         ('a1000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid, ('a2000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid
  from generate_series(1, 6) n;

-- 1: ZX, offline then online; 2: ZX, online; 3: ZX, online then offline; 4: ZY, online;
-- 5: ZY then ZX, online (its latest check is in ZX); 6: no check
insert into server_statuses (server_uuid, status, country, info_page_available, created_at)
  select ('a3000000-0000-0000-0002-' || lpad(s::text, 12, '0'))::uuid, st, c, false, now()::timestamp - (ago || ' hours')::interval
  from (values (1, false, 'ZX', 5), (1, true, 'ZX', 1), (2, true, 'ZX', 1), (3, true, 'ZX', 5), (3, false, 'ZX', 1),
               (4, true, 'ZY', 1), (5, true, 'ZY', 5), (5, true, 'ZX', 1)) v (s, st, c, ago);

set local role anon;

select is((select active::int from v_server_countries where country = 'ZX'), 3, 'the first has the 3 servers found online at their latest check');
select is((select inactive::int from v_server_countries where country = 'ZX'), 1, 'and the 1 found offline');
select is((select active::int from v_server_countries where country = 'ZY'), 1, 'the second has its 1 online server, the one that moved to the first not counted');
select is((select inactive::int from v_server_countries where country = 'ZY'), 0, 'and none offline');
select is((select count(*)::int from v_server_countries where country in ('ZX', 'ZY')), 2, 'a location has one row');
select is((select count(*)::int from v_server_countries where country is null or country = ''), 0, 'a server with no check is in no location');
select is((select count(*)::int from v_server_summaries where server_uuid in (select uuid from servers where host_uuid::text like 'a1000000-0000-0000-0002-%')), 6, 'every server, checked or not, is listed');

select * from finish();
rollback;
