import { assertEquals } from 'jsr:@std/assert@1';
import type { Answer, Protocol } from '../../ports/ports.ts';
import { setup as setupOf } from './world.ts';

const KEY = '64jc_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E';
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const setup = () => setupOf('addServer');

const invalid: Answer = { http: 400, body: { status: 1, error: 'Invalid URI format' } };

// US-B47
Deno.test('add-server: no uri is a 400 Missing uri', async () => {
  const { store, logic } = setup();
  for (const body of [{}, { uri: '' }, null, undefined]) {
    assertEquals(await logic.add(body), { http: 400, body: { error: 'Missing uri' } });
  }
  assertEquals(store.servers, []);
});

// US-B47
Deno.test('add-server: an address that is not a SMP or XFTP server\'s is a 400 with status 1', async () => {
  const { store, logic } = setup();
  for (const uri of ['https://smp.example.com', 'smp://smp.example.com', 'ftp://k@smp.example.com', 'not a uri']) {
    assertEquals(await logic.add({ uri }), invalid, uri);
  }
  assertEquals(store.servers, []);
});

// US-B44
Deno.test('add-server: a SMP address is stored with protocol 1, its host, identity and no port', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ uri: `smp://${KEY}@smp.example.com` }), { http: 204 });
  assertEquals(store.servers, [{ protocol: 1, host: 'smp.example.com', identity: KEY, port: null }]);
});

// US-B44
Deno.test('add-server: an XFTP address is stored with protocol 2, and its default port 443 is no port', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ uri: `xftp://${KEY}@xftp.example.com:443` }), { http: 204 });
  assertEquals(store.servers, [{ protocol: 2, host: 'xftp.example.com', identity: KEY, port: null }]);
  assertEquals([...store.hosts.keys()], ['xftp.example.com']);
});

// US-B44
Deno.test("add-server: the default port of the server's type is no port, any other is kept apart from the host", async () => {
  const cases = [
    ['smp', 'smp.example.com:5223', 'smp.example.com', null],
    ['smp', 'smp.example.com:443', 'smp.example.com', 443],
    ['smp', 'smp.example.com:5224', 'smp.example.com', 5224],
    ['smp', 'smp.example.com:65535', 'smp.example.com', 65535],
    ['xftp', 'xftp.example.com', 'xftp.example.com', null],
    ['xftp', 'xftp.example.com:5223', 'xftp.example.com', 5223],
    ['smp', '203.0.113.7:5224', '203.0.113.7', 5224],
    ['smp', '[2001:db8::1]', '[2001:db8::1]', null],
    ['smp', '[2001:db8::1]:5223', '[2001:db8::1]', null],
    ['xftp', '[2001:db8::1]:5224', '[2001:db8::1]', 5224],
  ] as const;
  for (const [scheme, written, host, port] of cases) {
    const { store, logic } = setup();
    const uri = `${scheme}://${KEY}@${written}`;
    assertEquals(await logic.add({ uri }), { http: 204 }, uri);
    assertEquals(store.servers, [{ protocol: scheme === 'smp' ? 1 : 2, host, identity: KEY, port }], uri);
    assertEquals([...store.hosts.keys()], [host], uri);
  }
});

// US-B45
Deno.test('add-server: an address of several hosts is a server for each, of one identity', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ uri: `smp://${KEY}@smp.example.com,abcdefghijklmnop.onion` }), { http: 204 });
  assertEquals(store.servers, [
    { protocol: 1, host: 'smp.example.com', identity: KEY, port: null },
    { protocol: 1, host: 'abcdefghijklmnop.onion', identity: KEY, port: null },
  ]);
  assertEquals(store.identities.size, 1);
});

// US-B45
Deno.test('add-server: the port at the end of an address of several hosts is the port of each', async () => {
  const cases = [['5224', 5224], ['5223', null]] as const;
  for (const [written, port] of cases) {
    const { store, logic } = setup();
    const uri = `smp://${KEY}@smp.example.com,abcdefghijklmnop.onion:${written}`;
    assertEquals(await logic.add({ uri }), { http: 204 }, uri);
    assertEquals(store.servers, [
      { protocol: 1, host: 'smp.example.com', identity: KEY, port },
      { protocol: 1, host: 'abcdefghijklmnop.onion', identity: KEY, port },
    ], uri);
    assertEquals([...store.hosts.keys()], ['smp.example.com', 'abcdefghijklmnop.onion'], uri);
  }
});

// US-B46
Deno.test('add-server: an address stored twice is a 204 and changes nothing', async () => {
  const { store, logic } = setup();
  const uri = `smp://${KEY}@smp.example.com,abcdefghijklmnop.onion`;
  assertEquals(await logic.add({ uri }), { http: 204 });
  const servers = structuredClone(store.servers);
  assertEquals(await logic.add({ uri }), { http: 204 });
  assertEquals(store.servers, servers);
  assertEquals(store.identities.size, 1);
  assertEquals(store.hosts.size, 2);
});

// US-B46
Deno.test('add-server: an address with the default port and the same one without are one server', async () => {
  for (const [scheme, port] of [['smp', 5223], ['xftp', 443]] as const) {
    for (const order of [['', `:${port}`], [`:${port}`, '']]) {
      const { store, logic } = setup();
      for (const suffix of order) {
        assertEquals(await logic.add({ uri: `${scheme}://${KEY}@a.example.com${suffix}` }), { http: 204 });
      }
      assertEquals(store.servers.map((s) => [s.host, s.port]), [['a.example.com', null]], `${scheme} ${order}`);
    }
  }
});

// US-B46
Deno.test('add-server: the same host on another port is another server, stored once', async () => {
  const { store, logic } = setup();
  for (const suffix of ['', ':5224', ':5224']) {
    assertEquals(await logic.add({ uri: `smp://${KEY}@smp.example.com${suffix}` }), { http: 204 });
  }
  assertEquals(store.servers, [
    { protocol: 1, host: 'smp.example.com', identity: KEY, port: null },
    { protocol: 1, host: 'smp.example.com', identity: KEY, port: 5224 },
  ]);
  assertEquals(store.hosts.size, 1);
});

// US-B44 (the 500 of the answer is in the inbound port's doc)
Deno.test('add-server: a store that fails is a 500 with its status and message', async () => {
  const cases = [['identity', 3], ['host', 4], ['server', 5]] as const;
  for (const [step, status] of cases) {
    const { store, logic } = setup();
    store.failOn = step;
    assertEquals(
      await logic.add({ uri: `smp://${KEY}@smp.example.com` }),
      { http: 500, body: { status, error: `${step} store down` } },
      step,
    );
    assertEquals(store.servers, []);
  }
});

// The addresses next to the forbidden ranges, which are public.
const PUBLIC_HOSTS = ['11.0.0.1', '172.15.255.255', '172.32.0.1', '169.253.255.255', '192.167.255.255', '192.169.0.1'];
const FORBIDDEN_HOSTS = [
  'localhost', 'LOCALHOST', 'localhost:5223', '127.0.0.1', '127.255.255.254', '10.0.0.1', '10.255.255.255', '172.16.0.1',
  '172.31.255.254', '192.168.0.5', '169.254.1.1', '[::1]', '[fc00::1]', '[fd12:3456::1]', '[fe80::1]:5223',
];
const NOT_ALLOWED: Answer = { http: 400, body: { status: 4, error: 'Hostname is not allowed' } };

// US-B44
Deno.test('add-server: a password in the address is not kept, only the fingerprint is the identity', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ uri: `smp://${KEY}:pa55w0rd!@smp.example.com` }), { http: 204 });
  assertEquals(store.servers, [{ protocol: 1, host: 'smp.example.com', identity: KEY, port: null }]);
  assertEquals([...store.identities.keys()], [KEY]);
});

// US-B44
Deno.test('add-server: a fingerprint with its padding is accepted', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ uri: `smp://${KEY}=@smp.example.com` }), { http: 204 });
  assertEquals(store.servers.length, 1);
});

// US-B44
Deno.test('add-server: a public address next to the private ranges is stored', async () => {
  for (const host of PUBLIC_HOSTS) {
    const { store, logic } = setup();
    assertEquals(await logic.add({ uri: `smp://${KEY}@${host}` }), { http: 204 }, host);
    assertEquals(store.servers, [{ protocol: 1, host, identity: KEY, port: null }]);
  }
});

// US-B47
Deno.test('add-server: an address not of the form of a SMP or XFTP server\'s is a 400 with status 1', async () => {
  const { store, logic } = setup();
  const uris = [
    '1001',
    `SMP://${KEY}@smp.example.com`,
    `ftp://${KEY}@smp.example.com`,
    `smp://${b64url(new Uint8Array(20))}@smp.example.com`,
    `smp://@smp.example.com`,
    `smp://${KEY}@`,
    `smp://${KEY}@smp.example.com:99999`,
    `smp://${KEY}@smp.example.com:`,
    `smp://${KEY}@a;b`,
    `smp://${KEY}@smp.example.com,`,
    `smp://${KEY}@smp.example.com/path`,
    `smp://${KEY}@smp.example.com?x=1`,
    `smp://${KEY}@smp.example.com#x`,
    `smp://${KEY}:pa ss@smp.example.com`,
    `smp://${KEY}:pa/ss@smp.example.com`,
  ];
  for (const uri of uris) assertEquals(await logic.add({ uri }), invalid, uri);
  assertEquals(store.servers, []);
});

// US-B47
Deno.test('add-server: a port after a host that is not the last is a 400 with status 1', async () => {
  const { store, logic } = setup();
  const hosts = [
    'smp.example.com:5224,abcdefghijklmnop.onion',
    'smp.example.com:5223,abcdefghijklmnop.onion',
    'smp.example.com:5224,abcdefghijklmnop.onion:5224',
    'a.example.com,b.example.com:5224,c.example.com',
    '[2001:db8::1]:5224,smp.example.com',
  ];
  for (const written of hosts) {
    assertEquals(await logic.add({ uri: `smp://${KEY}@${written}` }), invalid, written);
  }
  assertEquals(store.servers, []);
  assertEquals(store.hosts.size, 0);
  assertEquals(store.identities.size, 0);
});

// US-B47
Deno.test('add-server: a forbidden host, alone or among others, is a 400 with status 4 and stores none of the hosts', async () => {
  const { store, logic } = setup();
  for (const host of FORBIDDEN_HOSTS) {
    assertEquals(await logic.add({ uri: `smp://${KEY}@${host}` }), NOT_ALLOWED, host);
    assertEquals(await logic.add({ uri: `xftp://${KEY}@smp.example.com,${host}` }), NOT_ALLOWED, `after ${host}`);
  }
  assertEquals(store.servers, []);
  assertEquals(store.hosts.size, 0);
  assertEquals(store.identities.size, 0);
});
