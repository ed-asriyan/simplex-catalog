-- US-D6 to US-D13, US-D28 and epic E: the relays find_relays finds by a visitor's conditions, as `anon`.
begin;
select plan(25);

create function public.t(ago interval) returns timestamp language sql as $$ select now()::timestamp - ago $$;
create function public.rid(letter text) returns uuid language sql as
  $$ select ('c1000000-0000-0000-0003-' || lpad(ascii(letter)::text, 12, '0'))::uuid $$;
-- the letters of this test's relays the groups let through, a letter for each row
create function public.found(groups jsonb) returns text language sql as
  $$ select coalesce(string_agg(substr(url, 12, 1), '' order by substr(url, 12, 1)), '') from find_relays(groups) where url like 'find-relay-%' $$;

create temp table given (letter text, url text, name text, added interval);
insert into given values
  ('a', 'find-relay-a.Example.test', 'Alpha_Relay', '7 days'),
  ('b', 'find-relay-b_x.test', 'Beta 100%', '7 days 1 minute'),
  ('c', 'find-relay-c.test', 'Never checked', '0'),
  ('d', 'find-relay-d.test', 'Dee', '1 day'),
  ('e', 'find-relay-e.test', 'Eee', '200 days');
insert into relays (uuid, url, created_at) select public.rid(letter), url, public.t(added) from given;
insert into relay_profiles (relay_uuid, name) select public.rid(letter), name from given where letter <> 'c';

-- a: its latest check differs from the one before; b: offline, last checked two days ago to the second; c: no check,
-- so no profile; d: online in 179 of 200 checks, 89.5%, the latest of them; e: last checked before the 90 days
insert into relay_statuses (relay_uuid, is_online, created_at) values
  (public.rid('a'), false, public.t('3 days')),
  (public.rid('a'), true, public.t('1 hour')),
  (public.rid('b'), false, public.t('2 days')),
  (public.rid('e'), true, public.t('100 days'));
insert into relay_statuses (relay_uuid, is_online, created_at)
  select public.rid('d'), n <= 179, public.t('10 days') - make_interval(mins => n) from generate_series(1, 200) n;

set local role anon;

-- US-D28b: with no condition, everything
select is(public.found('[]'), 'abde', 'no group finds every relay a check has reached');

-- US-D6, US-D28: the status at the latest check
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}]]'), 'ade', 'online at the latest check');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["offline"]}]]'), 'b', 'offline at the latest check');
select is(public.found('[[{"field": "status", "asked": "not", "values": ["online"]}]]'), 'b', 'not online');

-- US-D7, US-D8: a text, in any case, each character for itself
select is(public.found('[[{"field": "name", "asked": "contains", "text": "aLPHA"}]]'), 'a', 'the name contains it, in any case');
select is(public.found('[[{"field": "name", "asked": "lacks", "text": "alpha"}]]'), 'bde', 'the name does not contain it');
select is(public.found('[[{"field": "name", "asked": "contains", "text": "%"}]]'), 'b', '% is that character, not any text');
select is(public.found('[[{"field": "url", "asked": "contains", "text": "EXAMPLE"}]]'), 'a', 'the address contains it, in any case');
select is(public.found('[[{"field": "url", "asked": "contains", "text": "_"}]]'), 'b', '_ is that character, not any one');

-- US-D9: the uptime in whole percents
select is(public.found('[[{"field": "uptime30", "asked": "min", "percent": 90}]]'), 'd', 'at least 90%: 89.5% is 90%');
select is(public.found('[[{"field": "uptime30", "asked": "below", "percent": 90}]]'), 'ab', 'below 90%: a relay with no uptime is not');
select is(public.found('[[{"field": "uptime7", "asked": "nodata"}]]'), 'de', 'no data over 7 days: no check in them');
select is(public.found('[[{"field": "uptime90", "asked": "nodata"}]]'), 'e', 'no data over 90 days');

-- US-D6: the last check and when it was added, to the second
select is(public.found('[[{"field": "last_check", "asked": "last", "days": 2}]]'), 'ab', 'checked in the last 2 days, the 2 days ago to the second in it');
select is(public.found('[[{"field": "last_check", "asked": "older", "days": 2}]]'), 'de', 'checked more than 2 days ago');
select is(public.found('[[{"field": "created_at", "asked": "last", "days": 7}]]'), 'ad', 'added in the last 7 days, the 7 days ago to the second in it');
select is(public.found('[[{"field": "created_at", "asked": "older", "days": 7}]]'), 'be', 'added more than 7 days ago');

-- US-E5, US-E5b, US-D14: the groups, and a relay by its id
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}, {"field": "name", "asked": "contains", "text": "relay"}]]'), 'a', 'every condition of a group is met');
select is(public.found('[[{"field": "name", "asked": "contains", "text": "a"}], [{"field": "name", "asked": "contains", "text": "beta"}], [{"field": "name", "asked": "contains", "text": "relay"}]]'), 'ab', 'either group is met, a relay both let through found once');
select is(public.found('[[{"field": "uuid", "asked": "is", "values": ["c1000000-0000-0000-0003-000000000098"]}]]'), 'b', 'a relay of an id');

-- US-D3, US-D24: a relay with its latest check and its uptime
select results_eq(
  $$ select url, name, photo, is_online, uptime7, last_check, created_at from find_relays('[]') where uuid = public.rid('a') $$,
  $$ values ('find-relay-a.Example.test', 'Alpha_Relay', null::text, true, 0.5::float8, public.t('1 hour'), public.t('7 days')) $$,
  'a relay is given with its profile, its latest check and its uptime');
select results_eq(
  $$ select uptime7, uptime30, uptime90 from find_relays('[]') where uuid = public.rid('e') $$,
  $$ values (null::float8, null::float8, null::float8) $$,
  'a relay with no check in a period has no uptime over it');

-- a condition it does not know is an error, not everything
select throws_ok($$ select * from find_relays('[[{"field": "host", "asked": "contains", "text": "a"}]]') $$, null, null, 'a field relays do not have');
select throws_ok($$ select * from find_relays('[[{"field": "status", "asked": "min", "percent": 1}]]') $$, null, null, 'a question that is not of the field');

-- it runs with the rights of who asks, so the policies hold in it
reset role;
select is((select prosecdef from pg_proc where oid = 'public.find_relays(jsonb)'::regprocedure), false, 'find_relays runs as the caller');

select * from finish();
rollback;
