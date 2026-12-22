/**
 * Which pages a list of `total` items has, `size` to a page, and which of them a requested page opens (US-C10,
 * US-C11b). A list with no item has one page, the first, so the page buttons and the address are never of a page
 * that does not exist.
 */

/** How many pages `total` items fill, `size` to a page; at least 1 (US-C10). */
export function pageCount(total: number, size: number): number {
    return Math.max(1, Math.ceil(total / size));
}

/** The page a link to `requested` opens: that page, or the last one when it is past it (US-C11b). */
export function pageToOpen(requested: number, total: number, size: number): number {
    return Math.min(requested, pageCount(total, size));
}
