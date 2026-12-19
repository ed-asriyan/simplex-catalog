-- US-B40, US-B56, US-B56b, US-B56c: the address for complaints that v_server_summaries gives, as `anon` reads it:
-- the one the latest check that found the server answering holds, none while the server was never found
-- answering, or when that check holds none. A check that found the server not answering is not read.
begin;
select plan(7);

create function public.h() returns timestamp language sql as $$ select date_trunc('hour', now()::timestamp) $$;
create function public.sid(n int) returns uuid language sql as
  $$ select ('a3000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid $$;

insert into server_hosts (uuid, host)
  select ('a1000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid, 'complaints-' || n || '.test' from generate_series(1, 6) n;
insert into server_identities (uuid, identity)
  select ('a2000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid, 'complaints-identity-' || n from generate_series(1, 6) n;
insert into servers (uuid, protocol, host_uuid, identity_uuid)
  select public.sid(n), 1, ('a1000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid, ('a2000000-0000-0000-0002-' || lpad(n::text, 12, '0'))::uuid
  from generate_series(1, 6) n;

-- 1 has no check; 2 answered once with an address; 3 answered with an address, then with none;
-- 4 answered with an address, then was not answering; 5 answered with two addresses and was then not answering
-- with a check that holds one too; 6 was only ever not answering
insert into server_statuses (server_uuid, status, country, info_page_available, created_at, complaints_address) values
  (public.sid(2), true, 'DE', false, public.h() - interval '3 hours', 'https://smp.example.com/a#two'),
  (public.sid(3), true, 'DE', false, public.h() - interval '3 hours', 'https://smp.example.com/a#three'),
  (public.sid(3), true, 'DE', false, public.h() - interval '2 hours', null),
  (public.sid(4), true, 'DE', false, public.h() - interval '3 hours', 'https://smp.example.com/a#four'),
  (public.sid(4), false, 'DE', false, public.h() - interval '2 hours', null),
  (public.sid(5), true, 'DE', false, public.h() - interval '4 hours', 'https://smp.example.com/a#five-old'),
  (public.sid(5), true, 'DE', false, public.h() - interval '3 hours', 'https://smp.example.com/a#five-new'),
  (public.sid(5), false, 'DE', false, public.h() - interval '2 hours', 'https://smp.example.com/a#five-offline'),
  (public.sid(6), false, 'DE', false, public.h() - interval '2 hours', null);

set local role anon;

select is((select complaints_address from v_server_summaries where server_uuid = public.sid(1)), null, 'a server with no check has no address for complaints');
select is((select complaints_address from v_server_summaries where server_uuid = public.sid(2)), 'https://smp.example.com/a#two', 'a server found answering with an address has it (US-B56)');
select is((select complaints_address from v_server_summaries where server_uuid = public.sid(3)), null, 'a server found answering with none after an address has none (US-B56b)');
select is((select complaints_address from v_server_summaries where server_uuid = public.sid(4)), 'https://smp.example.com/a#four', 'a server found not answering keeps the address of its last check that found it answering (US-B56c)');
select is((select complaints_address from v_server_summaries where server_uuid = public.sid(5)), 'https://smp.example.com/a#five-new', 'the address is the newest answering check''s, and a check that found it not answering is not read (US-B56c)');
select is((select complaints_address from v_server_summaries where server_uuid = public.sid(6)), null, 'a server never found answering has none');
select is((select count(*)::int from v_server_summaries where server_uuid in (select public.sid(n) from generate_series(1, 6) n)), 6, 'a server has one row, however many addresses its checks hold');

select * from finish();
rollback;
