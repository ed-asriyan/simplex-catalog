import { tick } from 'svelte';
import type { ListName } from '@/ports';
import { leaveAt, returned } from './arriving';

/**
 * Keeps the place in a list: a page turned opens at its start, and the list opened again from the page of one of its
 * things is where it was, the focus on the thing. `tile` is the element that holds it.
 */
export function keepPlace(list: ListName, state: () => { read: boolean; loading: boolean; page: number }, tile: () => HTMLElement | undefined): void {
    const back = returned(list);
    let placed = back === null;
    let page: number | null = null;

    $effect(() => {
        const leave = () => leaveAt(list);
        addEventListener('scroll', leave, { passive: true });
        return () => removeEventListener('scroll', leave);
    });

    $effect(() => {
        const { read, loading, page: now } = state();
        if (!read || loading) return;
        const turned = page !== null && page !== now;
        page = now;
        leaveAt(list);
        void tick().then(() => {
            if (!placed && back) {
                placed = true;
                scrollTo(0, back.top);
                const links = tile()?.querySelectorAll<HTMLElement>(`a[href="${back.from}"]`) ?? [];
                [...links].find(link => link.offsetParent)?.focus({ preventScroll: true });
            } else if (turned) {
                const top = tile();
                top?.focus({ preventScroll: true });
                top?.scrollIntoView();
            }
        });
    });
}
