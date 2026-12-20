// What the logic of `add-bot` and `add-relay` share of reading a request: the field of a body, a URL that may
// not parse, and the answers of an address refused. The texts are the ones the website shows the visitor as they
// are (US-B47, US-C20, US-D20), so they are written once, and the hosts that are never added.

import type { Answer } from '../../../ports/submissions/ports.ts';

/**
 * The IPv4 and IPv6 hosts that are never added, loopback, private and link-local: a catalog on the internet cannot
 * check them (US-C20, US-D20, US-B47). `localhost` is one by name.
 */
const forbiddenIpv4 = ([a, b]: number[]): boolean =>
  a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);

/** The eight 16-bit groups of an IPv6 address, or null when the text is none. */
const ipv6Groups = (text: string): number[] | null => {
  if (!/^[\da-f:]+$/.test(text) || (text.match(/::/g) ?? []).length > 1) return null;
  const [head, tail] = text.includes('::') ? text.split('::') : [text, null];
  const part = (side: string) => (side === '' ? [] : side.split(':'));
  const left = part(head);
  const right = tail === null ? [] : part(tail);
  const missing = 8 - left.length - right.length;
  if (tail === null ? missing !== 0 : missing < 1) return null;
  const groups = [...left, ...Array<string>(tail === null ? 0 : missing).fill('0'), ...right];
  return groups.every((g) => /^[\da-f]{1,4}$/.test(g)) ? groups.map((g) => parseInt(g, 16)) : null;
};

const forbiddenIpv6 = (g: number[]): boolean =>
  (g.slice(0, 7).every((x) => x === 0) && g[7] === 1) || (g[0] & 0xfe00) === 0xfc00 || (g[0] & 0xffc0) === 0xfe80;

/**
 * Whether the host, with or without its port, is one that is never added: `localhost` (in any case) and the loopback,
 * private and link-local addresses (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`,
 * `169.254.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`). An IPv6 address is in brackets or bare. A host is judged as
 * written: a name that resolves to a private address is not known here.
 */
export const isBannedHost = (host: string): boolean => {
  const lower = host.toLowerCase();
  const bracketed = lower.match(/^\[([^\]]*)\](?::\d+)?$/);
  const bare = bracketed ? bracketed[1] : /^[\da-f:]*:[\da-f:]*$/.test(lower) && lower.split(':').length > 2 ? lower : lower.replace(/:\d+$/, '');
  const name = bare.replace(/\.$/, '');
  if (name === 'localhost') return true;
  const v4 = name.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) return forbiddenIpv4(v4.slice(1).map(Number));
  const v6 = ipv6Groups(name);
  return v6 !== null && forbiddenIpv6(v6);
};

/**
 * The field of a request's JSON, of any shape: a body that is not an object has none. A value that is not
 * text is returned as it is, for the caller to refuse.
 */
export const fieldOf = (body: unknown, name: string): unknown =>
  typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[name] : undefined;

/** The URL of the text, or null when the text is none. */
export const parseUrl = (text: string): URL | null => {
  try {
    return new URL(text);
  } catch {
    return null;
  }
};

const refused = (status: number, error: string): Answer => ({ http: 400, body: { status, error } });

/** The request has no `field`. */
export const missing = (field: string): Answer => ({ http: 400, body: { error: `Missing ${field}` } });
/** 1: not a URL. */
export const notAUrl = (): Answer => refused(1, 'Invalid URL format');
/** 2: not HTTPS. */
export const notHttps = (): Answer => refused(2, 'URL has invalid format. Schema must be HTTPS');
/** 4: a host that is never added. */
export const hostNotAllowed = (): Answer => refused(4, 'Hostname is not allowed');
/** 6: the address of its kind, but what it carries cannot be read. */
export const invalidContactData = (): Answer => refused(6, 'URL has invalid format. Invalid contact data.');
/** 3: an address of another kind. */
export const notOfKind = (kind: 'bot' | 'relay'): Answer => refused(3, `URL is not a ${kind} address`);

/** 500 with status 3 and the database's message, when the address could not be stored. */
export const notStored = (error: string): Answer => ({ http: 500, body: { status: 3, error } });
