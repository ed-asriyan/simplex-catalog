// The logic of the `add-bot` function: it turns the body of a request into the answer, over the bot store
// (US-C16…US-C21). A bot is stored by the address as given, not approved; one already stored is the store's
// error, which the visitor reads as it is.
//
// A bot's address is a short link (`/a#<32-byte key>`, which may go on with the hosts, port and certificate of its
// server, `short-link.ts`) or a full address (`/contact`, with the bot's SMP server in the fragment's `smp`). A group's
// link is the same full address with a `groupLinkId` in its `data`, and is not a bot's. A short link is read first, so
// what is unreadable in it is refused before its hosts are; any other address has its host checked before its path, so
// a forbidden host is refused whatever it points to.

import type { AddBot } from '../ports/inbound.ts';
import type { BotStore } from '../ports/outbound.ts';
import type { Answer } from '../ports/types.ts';
import {
  fieldOf,
  hostNotAllowed,
  invalidContactData,
  isBannedHost,
  missing,
  notAUrl,
  notHttps,
  notOfKind,
  notStored,
  parseUrl,
} from './address.ts';
import { parseShortLink } from './short-link.ts';

const parseJson = (input: string): unknown => {
  try {
    return JSON.parse(input);
  } catch {
    return null;
  }
};

const isGroupLink = (data: string): boolean =>
  typeof (parseJson(data) as { groupLinkId?: unknown } | null)?.groupLinkId === 'string';

/** The answer that refuses the URL, or null when it is a bot's. */
const refusalOf = (url: URL): Answer | null => {
  if (url.protocol !== 'https:') return notHttps();

  if (url.pathname === '/a') {
    const { link } = parseShortLink(url, 'bot');
    if (!link) return invalidContactData();
    return link.hosts.some(isBannedHost) ? hostNotAllowed() : null;
  }
  if (isBannedHost(url.hostname)) return hostNotAllowed();
  if (url.pathname === '/contact') {
    const params = new URLSearchParams(url.hash.slice(2));
    const data = params.get('data');
    if (data && isGroupLink(data)) return notOfKind('bot');
    const smp = params.get('smp');
    if (!smp) return invalidContactData();
    return parseUrl(smp)?.protocol === 'smp:' ? null : invalidContactData();
  }
  return notOfKind('bot');
};

export class AddBotLogic implements AddBot {
  constructor(private readonly store: BotStore) {}

  async add(body: unknown): Promise<Answer> {
    const address = fieldOf(body, 'url');
    if (!address) return missing('url');
    const url = typeof address === 'string' ? parseUrl(address) : null;
    if (!url) return notAUrl();

    const refusal = refusalOf(url);
    if (refusal) return refusal;

    const stored = await this.store.insert(address as string);
    return stored.ok ? { http: 204 } : notStored(stored.error);
  }
}
