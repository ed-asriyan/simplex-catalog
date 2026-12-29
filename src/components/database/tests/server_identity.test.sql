-- US-B44, US-B45, US-B46, US-B50: a server is its protocol, its host, its identity and its port, the port null for
-- the protocol's default and a null port equal to a null one; its host is stored without a port.
begin;
select plan(16);

-- US-B44: the port is the server's; US-B49: the location is the host's; US-B50: the info page is the server's
select columns_are('public', 'servers',
  array['uuid', 'protocol', 'host_uuid', 'identity_uuid', 'port', 'created_at', 'complaints_address', 'info_page_available'],
  'a server has its port and whether it has an info page');
select columns_are('public', 'server_hosts', array['uuid', 'host', 'created_at', 'country'],
  'a host has its name and its location, and no port and no info page');
-- US-B44
select col_type_is('public', 'servers', 'port', 'integer', 'a port is an integer');
select col_is_null('public', 'servers', 'port', 'a server may have no port of its own');
select col_hasnt_default('public', 'servers', 'port', 'and has none unless one is given');
-- US-B50
select col_type_is('public', 'servers', 'info_page_available', 'boolean', 'an info page is there or not');
select col_not_null('public', 'servers', 'info_page_available', 'never unknown');
select col_default_is('public', 'servers', 'info_page_available', 'false', 'and not there until a check finds it');

insert into server_hosts (uuid, host) values ('a1000000-0000-0000-0000-000000000007', 'identity.test');
insert into server_identities (uuid, identity) values ('a2000000-0000-0000-0000-000000000007', 'identity-identity');

-- adds the SMP (1) or XFTP (2) server of that host and identity on a port, as `submissions` does: what is
-- there already is left as it is
create function public.add_server(p_protocol int, p_port int) returns void language plpgsql as $$
begin
  insert into servers (protocol, host_uuid, identity_uuid, port)
    values (p_protocol, 'a1000000-0000-0000-0000-000000000007', 'a2000000-0000-0000-0000-000000000007', p_port)
    on conflict (protocol, host_uuid, identity_uuid, port) do nothing;
end $$;
create function public.servers_of_the_host() returns table (protocol int, port int) language plpgsql as $$
begin
  return query select s.protocol::int, s.port from servers s
    where s.host_uuid = 'a1000000-0000-0000-0000-000000000007' order by 1, 2 nulls first;
end $$;

set local role service_role;

-- US-B44, US-B46: the default port is one server, however many times it is added
select lives_ok($$ select public.add_server(1, null) $$, 'service_role adds a server on the default port');
-- what the checks have found of it since
select lives_ok($$ update servers set info_page_available = true, complaints_address = 'https://smp.example.com/a#kept'
                   where host_uuid = 'a1000000-0000-0000-0000-000000000007' $$, 'a check finds its info page');
-- US-B46
select lives_ok($$ select public.add_server(1, null) $$, 'adding it again is no error');
select results_eq(
  $$ select port, info_page_available, complaints_address from servers where host_uuid = 'a1000000-0000-0000-0000-000000000007' $$,
  $$ values (null::int, true, 'https://smp.example.com/a#kept') $$,
  'and changes nothing: no second server, what is known of it stays');
-- US-B46: the key itself refuses a second one, two null ports being equal
select throws_ok(
  $$ insert into servers (protocol, host_uuid, identity_uuid, port)
     values (1, 'a1000000-0000-0000-0000-000000000007', 'a2000000-0000-0000-0000-000000000007', null) $$,
  '23505', null, 'no two servers have no port and are the same in all else');
-- US-B44, US-B45: another port is another server, and so is another type on the same port
select lives_ok($$ select public.add_server(1, 5224), public.add_server(1, 5224), public.add_server(2, null), public.add_server(2, 5224) $$,
  'service_role adds the host''s servers on another port and of the other type');
select results_eq(
  $$ select * from public.servers_of_the_host() $$,
  $$ values (1, null::int), (1, 5224), (2, null::int), (2, 5224) $$,
  'each protocol and port is one server, added once');
-- US-B46
select throws_ok(
  $$ insert into servers (protocol, host_uuid, identity_uuid, port)
     values (1, 'a1000000-0000-0000-0000-000000000007', 'a2000000-0000-0000-0000-000000000007', 5224) $$,
  '23505', null, 'no two servers are the same in protocol, host, identity and port');

select * from finish();
rollback;
