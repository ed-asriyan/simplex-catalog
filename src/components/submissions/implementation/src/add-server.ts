// The logic of the `add-server` function: it turns the body of a request into the answer, over the database
// (US-B43…US-B47). An address of several hosts is a server for each, of one identity and one port, and storing an
// address twice changes nothing, because the database finds a row before it inserts one.
//
// An address is `smp://` or `xftp://` in lower case, then the certificate's fingerprint, 32 bytes in base64url, with its
// `=` padding or without, and optionally `:` and the server's password, then `@` and the comma-separated hosts (a bare
// IPv6 address is in brackets), then optionally `:` and one port, the port of all the hosts, and nothing after it. A
// port after a host that is not the last is therefore not of the form. A host is stored without the port, and the
// protocol's default port, 5223 for SMP and 443 for XFTP, is stored as none, so that an address with it and one
// without are the same servers. The identity is the fingerprint as written, its padding included, as a server prints
// it and as the catalog keeps it: the password is the server's, shared with those it lets create queues, and is read
// to be refused or accepted but never kept in a catalog that is public. A forbidden host (`address.ts`) among the
// hosts refuses the whole address before anything is stored. A failure to store answers with the status of the step
// that failed: 3 the identity, 4 a host, 5 a server; the hosts already stored stay, which is harmless because adding
// the address again finds them.

import type { Answer, Protocol, Outbound } from '../../ports/ports.ts';
import { isBannedHost } from './address.ts';

const HOST = String.raw`(?:\[[\da-fA-F:]+\]|[A-Za-z0-9.-]+)`;
// The password: printable ASCII but `/`, `:` and `@`.
const PASSWORD = String.raw`[\x21-\x2e\x30-\x39\x3b-\x3f\x41-\x7e]+`;
const ADDRESS = new RegExp(String.raw`^(smp|xftp)://([A-Za-z0-9_-]{43}=?)(?::${PASSWORD})?@(${HOST}(?:,${HOST})*)(?::(\d{1,5}))?$`);

const PROTOCOLS: Record<string, { protocol: Protocol; defaultPort: number }> = {
  smp: { protocol: 1, defaultPort: 5223 },
  xftp: { protocol: 2, defaultPort: 443 },
};

const failed = (status: 3 | 4 | 5, error: string): Answer => ({ http: 500, body: { status, error } });

export class AddServerLogic {
  constructor(private readonly database: Outbound) {}

  async add(body: unknown): Promise<Answer> {
    const uri = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).uri : undefined;
    if (!uri) return { http: 400, body: { error: 'Missing uri' } };

    const match = typeof uri === 'string' ? uri.match(ADDRESS) : null;
    const written = match?.[4] === undefined ? null : Number(match[4]);
    if (!match || (written ?? 0) > 65535) {
      return { http: 400, body: { status: 1, error: 'Invalid URI format' } };
    }
    const [, scheme, identity, hostList] = match;
    const hosts = hostList.split(',');
    const { protocol, defaultPort } = PROTOCOLS[scheme];
    const port = written === defaultPort ? null : written;

    if (hosts.some(isBannedHost)) return { http: 400, body: { status: 4, error: 'Hostname is not allowed' } };

    const identityId = await this.database.identity(identity);
    if (!identityId.ok) return failed(3, identityId.error);

    for (const host of hosts) {
      const hostId = await this.database.host(host);
      if (!hostId.ok) return failed(4, hostId.error);
      const server = await this.database.server(protocol, hostId.value, identityId.value, port);
      if (!server.ok) return failed(5, server.error);
    }
    return { http: 204 };
  }
}
