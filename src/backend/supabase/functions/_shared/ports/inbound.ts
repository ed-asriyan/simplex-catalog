// What the functions' logic does with the body of a request, one interface per function. Each function's HTTP
// handler (`<function>/index.ts`: CORS, the method, JSON) calls its port and puts the answer on the wire, and
// does nothing else; the logic implements these over the outbound ports.
//
// The hosts that no function adds are `localhost` and the loopback, private and link-local addresses
// (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`):
// a catalog on the internet cannot check them. Below they are the forbidden hosts.

import type { Answer } from './types.ts';

/** Adds a server's address to the catalog (US-B43…US-B47, US-B54). */
export interface AddServer {
  /**
   * `body` is the request's JSON, of any shape: one that is not an object is answered as one without the
   * field. Answers 204 when the servers of the address are stored or were there; 400
   * `{ error: 'Missing uri' }` without a `uri`; 400 `{ status: 1, error: 'Invalid URI format' }` for an address
   * that is not, in this order, `smp` or `xftp` in lower case, `://`, a certificate fingerprint of 32 bytes in
   * base64url with, optionally, a `:` and a password, `@`, and hosts separated by `,`, each a host name, an
   * IPv4 address or an IPv6 address in brackets, with an optional port up to 65535, and nothing after them
   * (US-B44, US-B47); 400 `{ status: 4, error: 'Hostname is not allowed' }` for an address one of whose hosts
   * is a forbidden host, when it stores none of them (US-B47); and 500 `{ status: 3 | 4 | 5, error }` with the
   * database's message when the identity, a host or a server could not be stored.
   *
   * An address of several hosts is a server for each, of one identity: the fingerprint alone, as the password
   * is never kept (US-B45).
   */
  add(body: unknown): Promise<Answer>;
}

/** Adds a bot's address to the catalog, not approved (US-C16…US-C21). */
export interface AddBot {
  /**
   * `body` is the request's JSON, of any shape: one that is not an object is answered as one without the field.
   * Answers 204 when the address, a short link (`https://<host>/a#<key>`, its fragment going on with a `?` and
   * any of the parameters `h`, `p` and `c`, in any order) or a full address (`/contact`, with its `smp`), is
   * stored or was there (US-C17, US-C19); 400 `{ error: 'Missing url' }` without a `url`; and 400
   * `{ status, error }` for an address that is not a bot's: 1 not a URL, 2 not HTTPS, 3 a group's link or
   * any other path (US-C20), 4 a forbidden host as the link's host or among its `h` (US-C20), 6 a part that
   * cannot be read: a port in the host, a query before the `#`, a key or a `c` that is not 32 bytes in base64url,
   * a `p` that is not a number up to 65535, an `h` with a host that cannot be read, a full address without its
   * `smp` or with one that is not an `smp:` address (US-C18); and 500 `{ status: 3, error }` with the
   * database's message when it could not be stored.
   */
  add(body: unknown): Promise<Answer>;
}

/** Adds a relay's address to the catalog (US-D17…US-D21). */
export interface AddRelay {
  /**
   * `body` is the request's JSON, of any shape: one that is not an object is answered as one without the field.
   * Answers 204 when the address, a short link (`https://<host>/r#<key>` or `/r/`, its fragment going on with a
   * `?` and any of the parameters `h`, `p` and `c`, in any order), is stored or was there (US-D18, US-D19); 400
   * `{ error: 'Missing url' }` without a `url`; and 400 `{ status, error }` for an address that is not a relay's:
   * 1 not a URL, 2 not HTTPS, 3 a path other than `/r` and `/r/` (US-D20), 4 a forbidden host as the link's host
   * or among its `h` (US-D20), 6 a part that cannot be read: a port in the host, a query before the `#`, a key or
   * a `c` that is not 32 bytes in base64url, a `p` that is not a number up to 65535, an `h` with a host that
   * cannot be read (US-D20); and 500 `{ status: 3, error }` with the database's message when it could not be
   * stored.
   */
  add(body: unknown): Promise<Answer>;
}
