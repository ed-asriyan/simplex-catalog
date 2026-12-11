// The ports of the website's logic. The pages call the inbound ones (`inbound.ts`), which the logic implements;
// the logic reaches outside only through the outbound ones (`outbound.ts`), which the adapters implement over
// the component's `Outbound` and the browser; `types.ts` is what they exchange. `newWebsite` makes the adapters
// and the logic and hands the inbound ports to the pages; error reports and analytics are started there too.

export type * from './types';
export type * from './inbound';
export type * from './outbound';
