// Where the visitor is when a page opens: what the focus and the scroll of the page before leave behind.

import type { ListName } from '@/ports';

/** The address and the scroll each list was last seen at, while the website is open (US-B64, US-C32, US-D29). */
const places = new Map<ListName, { address: string; top: number }>();

let before = '';
let here = location.hash;
let moved = false;

const pathOf = (address: string) => address.split('?')[0];

/** Notes that the address changed, before whoever asks: a page may open before the website hears of the change. */
function look(): void {
    if (pathOf(location.hash) !== pathOf(here)) {
        before = here;
        moved = true;
    }
    here = location.hash;
}

export function leaveAt(list: ListName): void {
    if (pathOf(location.hash) === `#/${list}`) places.set(list, { address: location.hash, top: scrollY });
}

/** The way back to a list: as it was left, or its first page. */
export const wayBack = (list: ListName): string => `/${places.get(list)?.address ?? `#/${list}`}`;

/** When the list opens as it was left, from the page of one of its things: where it was, and that page's address. */
export function returned(list: ListName): { top: number; from: string } | null {
    look();
    const place = places.get(list);
    return place && place.address === location.hash && before.startsWith(`#/${list}/`) ? { top: place.top, from: `/${before}` } : null;
}

/** Gives a page's heading the focus when the visitor came to it from another page, so a keyboard goes on from there. */
export function heading(node: HTMLElement): void {
    look();
    node.tabIndex = -1;
    node.style.outline = 'none';
    if (moved) node.focus({ preventScroll: true });
    moved = false;
}
