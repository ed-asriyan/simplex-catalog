// What the catalogs of the servers, the bots and the relays read alike.

import type { ListCounts, Page, PageOf, Result, Sort } from '../ports';

/** A page of one item: for the item an id finds, or for how many there are. */
export const ONE: Page = { size: 1, number: 1 };

export const LATEST_CHECKED = { field: 'last_check', order: 'desc' } as const;

/** The sort, when it is by one of the fields; the latest checked first otherwise, for an address can say anything. */
export const sortBy = <Field extends string>(fields: readonly Field[], sort: Sort<string>): Sort<Field | 'last_check'> => {
    const field = fields.find(field => field === sort.field);
    return field ? { field, order: sort.order } : LATEST_CHECKED;
};

/** The item of a page of one; `null` when the page has none. */
export async function only<Item>(page: Promise<Result<PageOf<Item>>>): Promise<Result<Item | null>> {
    const read = await page;
    return read.ok ? { ok: true, value: read.value.items[0] ?? null } : read;
}

/** How many there are online, and in all, by the total of a page of each. */
export async function countsOf(online: Promise<Result<PageOf<unknown>>>, all: Promise<Result<PageOf<unknown>>>): Promise<Result<ListCounts>> {
    const [some, every] = await Promise.all([online, all]);
    if (!some.ok) return some;
    if (!every.ok) return every;
    return { ok: true, value: { online: some.value.total, all: every.value.total } };
}
