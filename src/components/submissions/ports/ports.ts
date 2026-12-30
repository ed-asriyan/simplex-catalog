// What `submissions` offers its functions, and what it needs from the database.
//
// The hosts that no address may have are `localhost` and the loopback, private and link-local addresses
// (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`):
// a catalog on the internet cannot check them. Below they are the forbidden hosts.

/**
 * What a function of the outside gives when what it does can fail: `ok` and the value, or not `ok` and the
 * message of why. A port never throws and its promise never rejects: a failure is this, and nothing else.
 */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** A request to a function: its HTTP method, and its body as text. */
export type Request = { method: string; body: string };

/**
 * How a function answers: an HTTP status and, but for 204, a JSON body; the website shows `error` to the
 * visitor as it is (US-B47, US-C20, US-D20). There is always one, whatever failed: no function throws or
 * rejects.
 */
export type Answer =
  | { http: 204 }
  | { http: 400 | 405 | 500; body: { status?: number; error: string } };

/** The protocol of a server as the database keeps it: 1 SMP, 2 XFTP. */
export type Protocol = 1 | 2;

/**
 * Each function first reads its request: `OPTIONS` is answered 204 (the browser's preflight), any method but
 * `POST` 405 `{ error: 'Method Not Allowed' }`, and a body that is not JSON 400 `{ error: 'Invalid JSON' }`. The
 * JSON may be of any shape: one that is not an object is answered as one without the field.
 */
export interface Inbound {
  /**
   * Adds a server's address (US-B43…US-B47, US-B54). Answers 204 when the servers of the address are stored or
   * were there; 400 `{ error: 'Missing uri' }` without a `uri`; 400 `{ status: 1, error: 'Invalid URI format' }`
   * for an address that is not, in this order, `smp` or `xftp` in lower case, `://`, a certificate fingerprint of
   * 32 bytes in base64url with, optionally, a `:` and a password, `@`, and hosts separated by `,`, each a host
   * name, an IPv4 address or an IPv6 address in brackets, then, optionally, a `:` and one port up to 65535, the
   * port of all the hosts, and nothing after it (US-B44, US-B45, US-B47); 400 `{ status: 4, error: 'Hostname is not allowed' }` for an address one of whose
   * hosts is a forbidden host, when it stores none of them (US-B47); and 500 `{ status: 3 | 4 | 5, error }` with
   * the database's message when the identity, a host or a server could not be stored.
   *
   * An address of several hosts is a server for each, of one identity, the fingerprint alone, as the password
   * is never kept, and of one port (US-B45). The default port of the protocol, 5223 for SMP and 443 for XFTP,
   * is stored as no port, so an address with it and one without are the same servers (US-B46).
   */
  addServer(request: Request): Promise<Answer>;

  /**
   * Adds a bot's address, not approved (US-C16…US-C21). Answers 204 when the address, a short link
   * (`https://<host>/a#<key>`, its fragment going on with a `?` and any of the parameters `h`, `p` and `c`, in
   * any order) or a full address (`/contact`, with its `smp`), is stored or was there (US-C17, US-C19); 400
   * `{ error: 'Missing url' }` without a `url`; and 400 `{ status, error }` for an address that is not a bot's:
   * 1 not a URL, 2 not HTTPS, 3 a group's link or any other path (US-C20), 4 a forbidden host as the link's host
   * or among its `h` (US-C20), 6 a part that cannot be read: a port in the host, a query before the `#`, a key or
   * a `c` that is not 32 bytes in base64url, a `p` that is not a number up to 65535, an `h` with a host that
   * cannot be read, a full address without its `smp` or with one that is not an `smp:` address (US-C18); and
   * 500 `{ status: 3, error }` with the database's message when it could not be stored.
   */
  addBot(request: Request): Promise<Answer>;

  /**
   * Adds a relay's address (US-D17…US-D21). Answers 204 when the address, a short link (`https://<host>/r#<key>`
   * or `/r/`, its fragment going on with a `?` and any of the parameters `h`, `p` and `c`, in any order), is
   * stored or was there (US-D18, US-D19); 400 `{ error: 'Missing url' }` without a `url`; and 400
   * `{ status, error }` for an address that is not a relay's: 1 not a URL, 2 not HTTPS, 3 a path other than `/r`
   * and `/r/` (US-D20), 4 a forbidden host as the link's host or among its `h` (US-D20), 6 a part that cannot be
   * read: a port in the host, a query before the `#`, a key or a `c` that is not 32 bytes in base64url, a `p`
   * that is not a number up to 65535, an `h` with a host that cannot be read (US-D20); and 500
   * `{ status: 3, error }` with the database's message when it could not be stored.
   */
  addRelay(request: Request): Promise<Answer>;
}

/**
 * Where what is accepted is stored. Each finds its row or inserts it, so storing an address twice changes
 * nothing; an error with the database's message when it could not.
 */
export interface Outbound {
  /** The id of the identity: a certificate fingerprint, without any password (US-B44). */
  identity(fingerprint: string): Promise<Result<string>>;
  /** The id of the host, as the address names it: a name, an IPv4 address or an IPv6 address in brackets, without a port (US-B44). */
  host(host: string): Promise<Result<string>>;
  /** Stores the server of that protocol, host, identity and port, `null` for the protocol's default (US-B44, US-B46). */
  server(protocol: Protocol, hostId: string, identityId: string, port: number | null): Promise<Result<void>>;
  /** Stores the bot's address, not approved. */
  insertBot(address: string): Promise<Result<void>>;
  /** Stores the relay's address. */
  insertRelay(url: string): Promise<Result<void>>;
}
