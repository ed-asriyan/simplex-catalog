import { assertEquals } from 'jsr:@std/assert@1';
import type { RelayStore } from '../ports/outbound.ts';
import type { Answer, Result } from '../ports/types.ts';
import { AddRelayLogic } from './add-relay.ts';

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const KEY = b64url(new Uint8Array(32).fill(7));
const FINGERPRINT = b64url(new Uint8Array(32).fill(9));
const SHORT = `https://smp.example.com/r#${KEY}`;
const FULL = `${SHORT}?h=abcdefghijklmnop.onion&p=5223&c=${FINGERPRINT}`;

/** In-memory relay store: a duplicate address does nothing. */
class FakeRelayStore implements RelayStore {
  urls: string[] = [];
  failWith: string | null = null;

  insert(url: string): Promise<Result<void>> {
    if (this.failWith) return Promise.resolve({ ok: false, error: this.failWith });
    if (!this.urls.includes(url)) {
      this.urls.push(url);
    }
    return Promise.resolve({ ok: true, value: undefined });
  }
}

const setup = () => {
  const store = new FakeRelayStore();
  return { store, logic: new AddRelayLogic(store) };
};

const refused = (status: number, error: string): Answer => ({ http: 400, body: { status, error } });
const NOT_RELAY = refused(3, 'URL is not a relay address');
const CONTACT = refused(6, 'URL has invalid format. Invalid contact data.');

// US-D20
Deno.test('add-relay: no url is a 400 Missing url', async () => {
  const { store, logic } = setup();
  for (const body of [{}, { url: '' }, null, undefined]) {
    assertEquals(await logic.add(body), { http: 400, body: { error: 'Missing url' } });
  }
  assertEquals(store.urls, []);
});

// US-D18
Deno.test('add-relay: a short link, with or without its other hosts, port and certificate, is stored exactly as given', async () => {
  for (const url of [SHORT, FULL]) {
    const { store, logic } = setup();
    assertEquals(await logic.add({ url }), { http: 204 });
    assertEquals(store.urls, [url]);
  }
});

// US-D20
Deno.test('add-relay: what is not a URL is a 400 with status 1', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ url: 'not a url' }), refused(1, 'Invalid URL format'));
  assertEquals(store.urls, []);
});

// US-D20
Deno.test('add-relay: a URL that is not HTTPS is a 400 with status 2', async () => {
  const { store, logic } = setup();
  assertEquals(
    await logic.add({ url: `http://smp.example.com/r#${KEY}` }),
    refused(2, 'URL has invalid format. Schema must be HTTPS'),
  );
  assertEquals(store.urls, []);
});

// US-D20
Deno.test('add-relay: a path other than /r is a 400 with status 3', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ url: `https://smp.example.com/a#${KEY}` }), NOT_RELAY);
  assertEquals(await logic.add({ url: 'https://smp.example.com' }), NOT_RELAY);
  assertEquals(store.urls, []);
});

// US-D20
Deno.test('add-relay: a port in the host part, a query, or a key, host, port or certificate that cannot be read is a 400 with status 6', async () => {
  const { store, logic } = setup();
  const urls = [
    `https://smp.example.com:5223/r#${KEY}`,
    `https://smp.example.com/r?x=1#${KEY}`,
    'https://smp.example.com/r',
    `https://smp.example.com/r#${b64url(new Uint8Array(16))}`,
    `${SHORT}?h=bad:host:with;junk`,
    `${SHORT}?p=70000`,
    `${SHORT}?p=abc`,
    `${SHORT}?c=${b64url(new Uint8Array(16))}`,
  ];
  for (const url of urls) assertEquals(await logic.add({ url }), CONTACT, url);
  assertEquals(store.urls, []);
});

// US-D20
Deno.test('add-relay: localhost among its hosts is a 400 with status 4', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ url: `https://localhost/r#${KEY}` }), refused(4, 'Hostname is not allowed'));
  assertEquals(await logic.add({ url: `${SHORT}?h=localhost` }), refused(4, 'Hostname is not allowed'));
  assertEquals(store.urls, []);
});

// US-D19
Deno.test('add-relay: an address stored twice is a 204 and changes nothing', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ url: SHORT }), { http: 204 });
  assertEquals(await logic.add({ url: SHORT }), { http: 204 });
  assertEquals(store.urls, [SHORT]);
});

// US-D18
Deno.test('add-relay: a store that fails is a 500 with status 3 and its message', async () => {
  const { store, logic } = setup();
  store.failWith = 'database down';
  assertEquals(await logic.add({ url: SHORT }), { http: 500, body: { status: 3, error: 'database down' } });
});

// The addresses next to the forbidden ranges, which are public.
const PUBLIC_HOSTS = ['11.0.0.1', '172.15.255.255', '172.32.0.1', '169.253.255.255', '192.167.255.255', '192.169.0.1'];
const FORBIDDEN_HOSTS = [
  'localhost', 'LOCALHOST', '127.0.0.1', '127.255.255.254', '10.0.0.1', '10.255.255.255', '172.16.0.1', '172.31.255.254',
  '192.168.0.5', '169.254.1.1', '[::1]', '[fc00::1]', '[fd12:3456::1]', '[fe80::1]',
];
const NOT_ALLOWED = refused(4, 'Hostname is not allowed');

// US-D18
Deno.test('add-relay: a short link with a trailing slash, and its parameters in any order and each alone, is stored as given', async () => {
  const urls = [
    `https://smp.example.com/r/#${KEY}`,
    `${SHORT}?h=abcdefghijklmnop.onion,203.0.113.7,[2001:db8::1]&p=5223&c=${FINGERPRINT}`,
    `${SHORT}?h=smp2.example.com`,
    `${SHORT}?p=5223`,
    `${SHORT}?c=${FINGERPRINT}`,
    `${SHORT}?c=${FINGERPRINT}&p=5223&h=smp2.example.com`,
    `${SHORT}?p=5223&other=1`,
  ];
  for (const url of urls) {
    const { store, logic } = setup();
    assertEquals(await logic.add({ url }), { http: 204 }, url);
    assertEquals(store.urls, [url]);
  }
});

// US-D18
Deno.test('add-relay: a public address next to the private ranges is stored', async () => {
  for (const host of PUBLIC_HOSTS) {
    const { store, logic } = setup();
    const url = `https://${host}/r#${KEY}`;
    assertEquals(await logic.add({ url }), { http: 204 }, host);
    assertEquals(store.urls, [url]);
  }
});

// US-D20
Deno.test('add-relay: a path below /r is a 400 with status 3', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ url: `https://smp.example.com/r/x#${KEY}` }), NOT_RELAY);
  assertEquals(store.urls, []);
});

// US-D20
Deno.test('add-relay: a port in the host, or a query before the fragment, is a 400 with status 6', async () => {
  const { store, logic } = setup();
  assertEquals(await logic.add({ url: `https://smp.example.com:5223/r#${KEY}` }), CONTACT);
  assertEquals(await logic.add({ url: `https://smp.example.com/r?p=5223#${KEY}` }), CONTACT);
  assertEquals(store.urls, []);
});

// US-D20
Deno.test('add-relay: a certificate that is not 32 bytes, a port that is not a number up to 65535, or a host that cannot be read is a 400 with status 6', async () => {
  const { store, logic } = setup();
  const urls = [
    `${SHORT}?c=abc`,
    `${SHORT}?c=`,
    `${SHORT}?p=65536`,
    `${SHORT}?p=`,
    `${SHORT}?h=a;b&c=${FINGERPRINT}`,
    `${SHORT}?h=smp2.example.com,a b`,
  ];
  for (const url of urls) assertEquals(await logic.add({ url }), CONTACT, url);
  assertEquals(store.urls, []);
});

// US-D20
Deno.test('add-relay: a forbidden host, as the link\'s host or among its hosts, is a 400 with status 4', async () => {
  const { store, logic } = setup();
  for (const host of FORBIDDEN_HOSTS) {
    assertEquals(await logic.add({ url: `https://${host}/r#${KEY}` }), NOT_ALLOWED, host);
    assertEquals(await logic.add({ url: `${SHORT}?h=${host}` }), NOT_ALLOWED, `h=${host}`);
  }
  assertEquals(await logic.add({ url: `${SHORT}?h=smp2.example.com,192.168.0.5&p=5223` }), NOT_ALLOWED);
  assertEquals(store.urls, []);
});
