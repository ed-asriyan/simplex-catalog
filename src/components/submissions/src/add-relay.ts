// The logic of the `add-relay` function: it turns the body of a request into the answer, over the database
// (US-D17…US-D21). A relay is stored by the address as given; one already stored is the database's error, which the
// visitor reads as it is.
//
// The address is read as a short link first (`short-link.ts`), so its path, its authority and its fragment are
// refused before its hosts are: a forbidden host among the hosts is refused only for an address that is otherwise a
// relay's.

import type { Answer, Outbound } from '../../../ports/submissions/ports.ts';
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
import { parseShortLink, ShortLinkError } from './short-link.ts';

/** The answer that refuses the URL, or null when it is a relay's. */
const refusalOf = (url: URL): Answer | null => {
  const { link, error } = parseShortLink(url, 'relay');
  if (!link) {
    switch (error) {
      case ShortLinkError.InvalidProtocol:
        return notHttps();
      case ShortLinkError.NotOfKind:
        return notOfKind('relay');
      default:
        return invalidContactData();
    }
  }
  return link.hosts.some(isBannedHost) ? hostNotAllowed() : null;
};

export class AddRelayLogic {
  constructor(private readonly database: Outbound) {}

  async add(body: unknown): Promise<Answer> {
    const address = fieldOf(body, 'url');
    if (!address) return missing('url');
    const url = typeof address === 'string' ? parseUrl(address) : null;
    if (!url) return notAUrl();

    const refusal = refusalOf(url);
    if (refusal) return refusal;

    const stored = await this.database.insertRelay(address as string);
    return stored.ok ? { http: 204 } : notStored(stored.error);
  }
}
