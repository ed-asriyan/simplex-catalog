-- US-C6 to US-C11, US-C30, US-C31 and epic E: the bots find_bots finds by a visitor's conditions and search, as `anon`.
begin;
select plan(29);

create function public.t(ago interval) returns timestamp language sql as $$ select now()::timestamp - ago $$;
create function public.bid(letter text) returns uuid language sql as
  $$ select ('b1000000-0000-0000-0003-' || lpad(ascii(letter)::text, 12, '0'))::uuid $$;
-- the letters of this test's bots the groups and the text let through, a letter for each row
create function public.found(groups jsonb, search text default '') returns text language sql as
  $$ select coalesce(string_agg(right(address, 1), '' order by right(address, 1)), '') from find_bots(groups, search) where address like 'find-bot-%' $$;

create temp table given (letter text, name text, description text, added interval, approved boolean);
insert into given values
  ('a', 'Weather_Bot', 'Echo of the sky', '7 days', true),
  ('b', 'Echo 100%', null, '7 days 1 minute', true),
  ('c', 'Plain', 'Nothing', '0', true),
  ('d', 'Dee', null, '1 day', true),
  ('e', 'Eee', null, '1 day', true),
  ('f', 'Echo not approved', 'Echo', '1 day', null);
insert into bots (uuid, address, approved, created_at) select public.bid(letter), 'find-bot-' || letter, approved, public.t(added) from given;
insert into bot_profiles (bot_uuid, name, description) select public.bid(letter), name, description from given;

-- a: its latest check differs from the one before; b: offline, last checked two days ago to the second; c: no check;
-- d and e: online in 179 of 200 checks, 89.5%, and 447 of 500, 89.4%, the latest of them; f: not approved
insert into bot_statuses (bot_uuid, is_online, created_at) values
  (public.bid('a'), false, public.t('3 days')),
  (public.bid('a'), true, public.t('1 hour')),
  (public.bid('b'), false, public.t('2 days')),
  (public.bid('f'), true, public.t('1 hour'));
insert into bot_statuses (bot_uuid, is_online, created_at)
  select public.bid('d'), n <= 179, public.t('10 days') - make_interval(mins => n) from generate_series(1, 200) n;
insert into bot_statuses (bot_uuid, is_online, created_at)
  select public.bid('e'), n <= 447, public.t('10 days') - make_interval(mins => n) from generate_series(1, 500) n;

set local role anon;

-- US-C30, US-C31b, US-C23: with no condition and no search, everything a visitor may see
select is(public.found('[]'), 'abcde', 'no group and no text find every approved bot, and no other');

-- US-C7, US-C7b, US-C31: the status at the latest check
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}]]'), 'ade', 'online at the latest check');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["offline"]}]]'), 'b', 'offline at the latest check');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["unknown"]}]]'), 'c', 'unknown: no check has reached it');
select is(public.found('[[{"field": "status", "asked": "not", "values": ["online"]}]]'), 'bc', 'not online: offline, or not checked');

-- US-C7c: the uptime in whole percents
select is(public.found('[[{"field": "uptime30", "asked": "min", "percent": 90}]]'), 'd', 'at least 90%: 89.5% is 90%, 89.4% is not');
select is(public.found('[[{"field": "uptime30", "asked": "below", "percent": 90}]]'), 'abe', 'below 90%: a bot with no uptime is not');
select is(public.found('[[{"field": "uptime30", "asked": "nodata"}]]'), 'c', 'no data over 30 days: never checked');
select is(public.found('[[{"field": "uptime7", "asked": "nodata"}]]'), 'cde', 'no data over 7 days: no check in them');
select is(public.found('[[{"field": "uptime90", "asked": "min", "percent": 60}]]'), 'de', 'over 90 days');

-- US-C7: the last check and when it was added, to the second
select is(public.found('[[{"field": "last_check", "asked": "last", "days": 2}]]'), 'ab', 'checked in the last 2 days, the 2 days ago to the second in it');
select is(public.found('[[{"field": "last_check", "asked": "older", "days": 2}]]'), 'de', 'checked more than 2 days ago: one never checked is not');
select is(public.found('[[{"field": "created_at", "asked": "last", "days": 7}]]'), 'acde', 'added in the last 7 days, the 7 days ago to the second in it');
select is(public.found('[[{"field": "created_at", "asked": "older", "days": 7}]]'), 'b', 'added more than 7 days ago');

-- US-C6: the search
select is(public.found('[]', 'eCHO'), 'ab', 'the name or the description contains it, in any case');
select is(public.found('[]', '%'), 'b', '% is that character, not any text');
select is(public.found('[]', '_'), 'a', '_ is that character, not any one');
select is(public.found('[]', 'Bot Echo'), '', 'a text across the name and the description is in neither');
select is(public.found('[]', 'no bot has this'), '', 'US-C8: a text no bot has finds none');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}]]', 'echo'), 'a', 'US-C9: the search and the conditions together');
select is(public.found('[[{"field": "status", "asked": "is", "values": ["online"]}], [{"field": "status", "asked": "is", "values": ["offline"]}]]', 'echo'), 'ab', 'the search holds in every group');

-- US-E5b, US-C12: the groups, and a bot by its id
select is(public.found('[[{"field": "status", "asked": "is", "values": ["offline"]}], [{"field": "status", "asked": "is", "values": ["unknown"]}]]'), 'bc', 'either group is met');
select is(public.found('[[{"field": "uuid", "asked": "is", "values": ["b1000000-0000-0000-0003-000000000098"]}]]'), 'b', 'a bot of an id');
select is(public.found('[[{"field": "uuid", "asked": "is", "values": ["b1000000-0000-0000-0003-000000000102"]}]]'), '', 'a bot not approved is not found by its id');

-- US-C1, US-C28: a bot with its latest check and its uptime
select results_eq(
  $$ select address, name, description, photo, is_online, uptime7, last_check, created_at from find_bots('[]', '') where uuid = public.bid('a') $$,
  $$ values ('find-bot-a', 'Weather_Bot', 'Echo of the sky', null::text, true, 0.5::float8, public.t('1 hour'), public.t('7 days')) $$,
  'a bot is given with its profile, its latest check and its uptime');
select results_eq(
  $$ select is_online, last_check, uptime7, uptime30, uptime90 from find_bots('[]', '') where uuid = public.bid('c') $$,
  $$ values (null::boolean, null::timestamp, null::float8, null::float8, null::float8) $$,
  'a bot never checked has no status, no last check and no uptime');

-- a condition it does not know is an error, not everything
select throws_ok($$ select * from find_bots('[[{"field": "host", "asked": "contains", "text": "a"}]]', '') $$, null, null, 'a field bots do not have');
select throws_ok($$ select * from find_bots('[[{"field": "status", "asked": "min", "percent": 1}]]', '') $$, null, null, 'a question that is not of the field');

-- it runs with the rights of who asks, so the policies hold in it
reset role;
select is((select prosecdef from pg_proc where oid = 'public.find_bots(jsonb, text)'::regprocedure), false, 'find_bots runs as the caller');

select * from finish();
rollback;
