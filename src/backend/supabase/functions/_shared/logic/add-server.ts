// The logic of the `add-server` function: it turns the body of a request into the answer, over the server store
// (US-B43…US-B47). An address of several hosts is a server for each, of one identity, and storing an address
// twice changes nothing, because the store finds a row before it inserts one.
//
// An address is `smp://` or `xftp://` in lower case, then the certificate's fingerprint, 32 bytes in base64url, with its
// `=` padding or without, and optionally `:` and the server's password, then `@` and the comma-separated hosts, each
// with an optional port that stays part of the host (a bare IPv6 address is in brackets), and nothing after them. The
// identity is the fingerprint as written, its padding included, as a server prints it and as the catalog keeps it: the
// password is the server's, shared with those it lets create queues, and is read to be refused or accepted but never
// kept in a catalog that is public. A forbidden host
// (`address.ts`) among the hosts refuses the whole address before anything is stored. A store failure answers with the
// status of the step that failed: 3 the identity, 4 a host, 5 a server; the hosts already stored stay, which is
// harmless because adding the address again finds them.

import type { AddServer } from '../ports/inbound.ts';
import type { ServerStore } from '../ports/outbound.ts';
import type { Answer, Protocol } from '../ports/types.ts';
import { isBannedHost } from './address.ts';

const HOST = String.raw`(?:\[[\da-fA-F:]+\]|[A-Za-z0-9.-]+)(?::\d{1,5})?`;
// The password: printable ASCII but `/`, `:` and `@`.
const PASSWORD = String.raw`[\x21-\x2e\x30-\x39\x3b-\x3f\x41-\x7e]+`;
const ADDRESS = new RegExp(String.raw`^(smp|xftp)://([A-Za-z0-9_-]{43}=?)(?::${PASSWORD})?@(${HOST}(?:,${HOST})*)$`);

const PROTOCOLS: Record<string, Protocol> = { smp: 1, xftp: 2 };

/** The port of a host as written, `host`, `host:port` or `[ipv6]:port`, or null when it has none. */
const portOf = (host: string): number | null => {
  const port = host.match(/:(\d+)$/);
  return port && !host.endsWith(']') ? Number(port[1]) : null;
};

const failed = (status: 3 | 4 | 5, error: string): Answer => ({ http: 500, body: { status, error } });

export class AddServerLogic implements AddServer {
  constructor(private readonly store: ServerStore) {}

  async add(body: unknown): Promise<Answer> {
    const uri = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).uri : undefined;
    if (!uri) return { http: 400, body: { error: 'Missing uri' } };

    const match = typeof uri === 'string' ? uri.match(ADDRESS) : null;
    const hosts = match?.[3].split(',');
    if (!match || !hosts || hosts.some((host) => (portOf(host) ?? 0) > 65535)) {
      return { http: 400, body: { status: 1, error: 'Invalid URI format' } };
    }
    const [, scheme, identity] = match;
    const protocol = PROTOCOLS[scheme];

    if (hosts.some(isBannedHost)) return { http: 400, body: { status: 4, error: 'Hostname is not allowed' } };

    const identityId = await this.store.identity(identity);
    if (!identityId.ok) return failed(3, identityId.error);

    for (const host of hosts) {
      const hostId = await this.store.host(host);
      if (!hostId.ok) return failed(4, hostId.error);
      const server = await this.store.server(protocol, hostId.value, identityId.value);
      if (!server.ok) return failed(5, server.error);
    }
    return { http: 204 };
  }
}
