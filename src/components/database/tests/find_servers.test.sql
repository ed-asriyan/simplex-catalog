-- US-B10 to US-B21, US-B40 and epic E: the servers find_servers finds by a visitor's conditions, as `anon`.
begin;
select plan(49);

create function public.t(ago interval) returns timestamp language sql as $$ select now()::timestamp - ago $$;
create function public.hour(ago int) returns timestamp language sql as $$ select date_trunc('hour', now()::timestamp) - make_interval(hours => ago) $$;
create function public.sid(letter text) returns uuid language sql as
  $$ select ('a3000000-0000-0000-0003-' || lpad(ascii(letter)::text, 12, '0'))::uuid $$;
-- the letters of this test's servers the groups let through, a letter for each row
create function public.found(groups jsonb) returns text language sql as
  $$ select coalesce(string_agg(substr(host, 6, 1), '' order by substr(host, 6, 1)), '') from find_servers(groups) where host like 'find-%' $$;

create temp table given (letter text, protocol int, host text, identity text, added interval);
insert into given values
  ('a', 1, 'find-a.Example.test', '64jcSfg_1', '7 days'),
  ('b', 2, 'find-b.test', 'b', '7 days 1 minute'),
  ('c', 1, 'find-c_x.test', 'c', '1 day'),
  ('d', 1, 'find-d%\.test', 'd', '0'),
  ('e', 1, 'find-e.test', 'e', '30 days'),
  ('f', 1, 'find-f.test', 'f', '30 days'),
  ('g', 1, 'find-g.test', 'g', '200 days');
insert into server_hosts (uuid, host) select ('a1000000-0000-0000-0003-' || lpad(ascii(letter)::text, 12, '0'))::uuid, host from given;
insert into server_identities (uuid, identity) select ('a2000000-0000-0000-0003-' || lpad(ascii(letter)::text, 12, '0'))::uuid, identity from given;
insert into servers (uuid, protocol, host_uuid, identity_uuid, created_at, complaints_address)
  select public.sid(letter), protocol, ('a1000000-0000-0000-0003-' || lpad(ascii(letter)::text, 12, '0'))::uuid,
         ('a2000000-0000-0000-0003-' || lpad(ascii(letter)::text, 12, '0'))::uuid, public.t(added), case letter when 'a' then 'https://smp.example.com/a#complaints' end
  from given;

-- a: its latest check, two days ago to the second, differs from the one before in all it found; b: offline, a minute
-- before those two days; c: on Tor; d: no check; e and f: online 179 of 200 hours, 89.5%, and 447 of 500, 89.4%;
-- g: last checked before the 90 days
insert into server_statuses (server_uuid, status, country, info_page_available, created_at) values
  (public.sid('a'), false, 'JP', false, public.t('12 days')),
  (public.sid('a'), true, 'DE', true, public.t('2 days')),
  (public.sid('b'), false, 'JP', false, public.t('2 days 1 minute')),
  (public.sid('c'), true, 'TOR', false, public.t('1 hour')),
  (public.sid('e'), false, 'BR', false, public.hour(199)),
  (public.sid('e'), true, 'BR', false, public.hour(178)),
  (public.sid('f'), false, 'BR', false, public.hour(499)),
  (public.sid('f'), true, 'BR', false, public.hour(446)),
  (public.sid('g'), true, 'FR', false, public.t('100 days'));

set local role anon;

-- US-E9: with no condition, everything
select is(public.found('[]'), 'abcdefg', 'no group finds everything');

-- US-B14, US-B14b: the status at the latest check
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}]]'), 'acefg', 'online at the latest check');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["offline"]}]]'), 'b', 'offline at the latest check');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["unknown"]}]]'), 'd', 'unknown: no check has reached it');
select is(public.found('[[{"field": "status", "asked": "not", "values": ["online"]}]]'), 'bd', 'not online: offline, or not checked');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["offline", "unknown"]}]]'), 'bd', 'offline or unknown');
select is(public.found('[[{"field": "status", "asked": "not", "values": ["offline", "unknown"]}]]'), 'acefg', 'neither offline nor unknown');

-- US-B13: the type
select is(public.found('[[{"field": "protocol", "asked": "is", "values": ["xftp"]}]]'), 'b', 'XFTP servers');
select is(public.found('[[{"field": "protocol", "asked": "not", "values": ["xftp"]}]]'), 'acdefg', 'not XFTP: the SMP ones');

-- US-B17, US-B18, US-B25: the location of the latest check
select is(public.found('[[{"field": "country", "asked": "is", "values": ["DE"]}]]'), 'a', 'in Germany at the latest check');
select is(public.found('[[{"field": "country", "asked": "is", "values": ["JP"]}]]'), 'b', 'a location an earlier check found is not where a server is');
select is(public.found('[[{"field": "country", "asked": "not", "values": ["DE"]}]]'), 'bcdefg', 'not in Germany: one with no location too');
select is(public.found('[[{"field": "country", "asked": "is", "values": ["DE", "TOR"]}]]'), 'ac', 'in either of two');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}, {"field": "country", "asked": "not", "values": ["TOR", "YGGDRASIL", "I2P"]}]]'), 'aefg', 'US-B26: online, and in none of the networks');

-- US-B15: the info page
select is(public.found('[[{"field": "info_page_available", "asked": "is", "values": [true]}]]'), 'a', 'with an info page at the latest check');
select is(public.found('[[{"field": "info_page_available", "asked": "is", "values": [false]}]]'), 'bcdefg', 'without one: a server not checked has none');
select is(public.found('[[{"field": "info_page_available", "asked": "not", "values": [true]}]]'), 'bcdefg', 'not with one');

-- US-B11, US-B12: a text, in any case, each character for itself
select is(public.found('[[{"field": "host", "asked": "contains", "text": "EXAMPLE"}]]'), 'a', 'the host contains it, in any case');
select is(public.found('[[{"field": "host", "asked": "lacks", "text": "example"}]]'), 'bcdefg', 'the host does not contain it, in any case');
select is(public.found('[[{"field": "host", "asked": "contains", "text": "_"}]]'), 'c', '_ is that character, not any one');
select is(public.found('[[{"field": "host", "asked": "contains", "text": "%"}]]'), 'd', '% is that character, not any text');
select is(public.found('[[{"field": "host", "asked": "contains", "text": "\\"}]]'), 'd', '\ is that character');
select is(public.found('[[{"field": "identity", "asked": "contains", "text": "64JC"}]]'), 'a', 'the identity contains it, in any case');
select is(public.found('[[{"field": "identity", "asked": "contains", "text": "g_1"}]]'), 'a', '_ is that character in an identity too');

-- US-B21: the uptime in whole percents, as the table shows it
select is(public.found('[[{"field": "uptime30", "asked": "min", "percent": 90}]]'), 'ce', 'at least 90%: 89.5% is 90% in the table, 89.4% is not');
select is(public.found('[[{"field": "uptime30", "asked": "below", "percent": 90}]]'), 'abf', 'below 90%: a server with no uptime is not');
select is(public.found('[[{"field": "uptime30", "asked": "min", "percent": 0}]]'), 'abcef', 'at least 0%: every server with an uptime');
select is(public.found('[[{"field": "uptime90", "asked": "nodata"}]]'), 'dg', 'no data: never checked, or not in the last 90 days');
select is(public.found('[[{"field": "uptime7", "asked": "min", "percent": 100}]]'), 'cef', 'over 7 days');
select is(public.found('[[{"field": "uptime90", "asked": "below", "percent": 1}]]'), 'b', 'over 90 days');

-- US-B10: the last check and when it was added, to the second
select is(public.found('[[{"field": "last_check", "asked": "last", "days": 2}]]'), 'ac', 'checked in the last 2 days, the 2 days ago to the second in it');
select is(public.found('[[{"field": "last_check", "asked": "older", "days": 2}]]'), 'befg', 'checked more than 2 days ago: one never checked is not');
select is(public.found('[[{"field": "created_at", "asked": "last", "days": 7}]]'), 'acd', 'added in the last 7 days, the 7 days ago to the second in it');
select is(public.found('[[{"field": "created_at", "asked": "older", "days": 7}]]'), 'befg', 'added more than 7 days ago');

-- US-B20, US-B40: by id, as a condition on the labels asks
select is(public.found('[[{"field": "uuid", "asked": "is", "values": ["a3000000-0000-0000-0003-000000000097", "a3000000-0000-0000-0003-000000000099"]}]]'), 'ac', 'the servers of these ids');
select is(public.found('[[{"field": "uuid", "asked": "not", "values": ["a3000000-0000-0000-0003-000000000097", "a3000000-0000-0000-0003-000000000099"]}]]'), 'bdefg', 'the servers of none of these ids');
select is(public.found('[[{"field": "uuid", "asked": "is", "values": []}]]'), '', 'of no id: none');
select is(public.found('[[{"field": "uuid", "asked": "not", "values": []}]]'), 'abcdefg', 'not of no id: all');

-- US-B10, US-E5, US-E5b: the conditions of a group together, and the groups each for itself
select is(public.found('[[{"field": "protocol", "asked": "is", "values": ["smp"]}, {"field": "status", "asked": "is", "values": ["online"]}, {"field": "created_at", "asked": "last", "days": 7}]]'), 'ac', 'every condition of a group is met');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}, {"field": "status", "asked": "is", "values": ["offline"]}]]'), '', 'conditions no server meets together find none');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}, {"field": "created_at", "asked": "last", "days": 7}], [{"field": "protocol", "asked": "is", "values": ["xftp"]}]]'), 'abc', 'either group is met');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}], [{"field": "protocol", "asked": "is", "values": ["smp"]}]]'), 'acdefg', 'a server both groups let through is found once');

-- US-B5, US-B40: a server with what its latest check found, and one no check has reached
select results_eq(
  $$ select protocol, host, identity, status, country, info_page_available, last_check, created_at, complaints_address from find_servers('[]') where uuid = public.sid('a') $$,
  $$ values ('smp', 'find-a.Example.test', '64jcSfg_1', true, 'DE', true, public.t('2 days'), public.t('7 days'), 'https://smp.example.com/a#complaints') $$,
  'a server is given with its host, its identity and what its latest check found');
select results_eq(
  $$ select status, last_check, uptime7, uptime30, uptime90, complaints_address from find_servers('[]') where uuid = public.sid('d') $$,
  $$ values (null::boolean, null::timestamp, null::float8, null::float8, null::float8, null::text) $$,
  'a server never checked has no status, no last check and no uptime');
-- US-B51
select results_eq(
  $$ select uptime7, uptime30, uptime90 from find_servers('[]') where uuid = public.sid('e') $$,
  $$ values (1::float8, 0.895::float8, 0.895::float8) $$,
  'and one checked its uptime over each period, 0 to 1');

-- a condition it does not know is an error, not everything
select throws_ok($$ select * from find_servers('[[{"field": "nonsense", "asked": "is", "values": ["a"]}]]') $$, null, null, 'a field it does not have');
select throws_ok($$ select * from find_servers('[[{"field": "status", "asked": "min", "percent": 1}]]') $$, null, null, 'a question that is not of the field');
select throws_ok($$ select * from find_servers('[[{"field": "status", "asked": "is", "values": ["asleep"]}]]') $$, null, null, 'a value the field does not have');

-- it runs with the rights of who asks, so the policies hold in it
reset role;
select is((select prosecdef from pg_proc where oid = 'public.find_servers(jsonb)'::regprocedure), false, 'find_servers runs as the caller');

select * from finish();
rollback;
