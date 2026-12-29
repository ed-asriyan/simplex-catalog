// The submissions as their functions make them, on an in-memory database: rows are found before they are
// inserted, so a duplicate does nothing; `failOn` makes one step of storing a server fail, `failWith` the
// storing of a bot or a relay.

import { newSubmissions } from '../index.ts';
import type { Answer, Inbound, Protocol, Request, Result } from '../../ports/ports.ts';
import type { Outbound } from '../../ports/ports.ts';

export class FakeDatabase implements Outbound {
  identities = new Map<string, string>();
  hosts = new Map<string, string>();
  servers: { protocol: Protocol; host: string; identity: string; port: number | null }[] = [];
  failOn: 'identity' | 'host' | 'server' | null = null;
  addresses: string[] = [];
  urls: string[] = [];
  failWith: string | null = null;

  private id(map: Map<string, string>, key: string): string {
    if (!map.has(key)) map.set(key, `id-${map.size + 1}`);
    return map.get(key)!;
  }
  private keyOf(map: Map<string, string>, id: string): string {
    return [...map].find(([, v]) => v === id)![0];
  }

  identity(fingerprint: string): Promise<Result<string>> {
    if (this.failOn === 'identity') return Promise.resolve({ ok: false, error: 'identity store down' });
    return Promise.resolve({ ok: true, value: this.id(this.identities, fingerprint) });
  }
  host(host: string): Promise<Result<string>> {
    if (this.failOn === 'host') return Promise.resolve({ ok: false, error: 'host store down' });
    return Promise.resolve({ ok: true, value: this.id(this.hosts, host) });
  }
  server(protocol: Protocol, hostId: string, identityId: string, port: number | null): Promise<Result<void>> {
    if (this.failOn === 'server') return Promise.resolve({ ok: false, error: 'server store down' });
    const host = this.keyOf(this.hosts, hostId);
    const identity = this.keyOf(this.identities, identityId);
    const same = (s: FakeDatabase['servers'][number]) =>
      s.protocol === protocol && s.host === host && s.identity === identity && s.port === port;
    if (!this.servers.some(same)) {
      this.servers.push({ protocol, host, identity, port });
    }
    return Promise.resolve({ ok: true, value: undefined });
  }
  insertBot(address: string): Promise<Result<void>> {
    if (this.failWith) return Promise.resolve({ ok: false, error: this.failWith });
    if (!this.addresses.includes(address)) this.addresses.push(address);
    return Promise.resolve({ ok: true, value: undefined });
  }
  insertRelay(url: string): Promise<Result<void>> {
    if (this.failWith) return Promise.resolve({ ok: false, error: this.failWith });
    if (!this.urls.includes(url)) this.urls.push(url);
    return Promise.resolve({ ok: true, value: undefined });
  }
}

/** A `POST` of the JSON of `body`. */
export const post = (body: unknown): Request => ({ method: 'POST', body: JSON.stringify(body ?? null) });

/** The database, and one function of the submissions made on it, which takes the JSON body of a `POST`. */
export const setup = (fn: keyof Inbound) => {
  const store = new FakeDatabase();
  const submissions = newSubmissions(store);
  return { store, logic: { add: (body: unknown): Promise<Answer> => submissions[fn](post(body)) } };
};
