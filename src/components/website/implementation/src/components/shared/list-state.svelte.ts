// What a list page shows and what its address says of it: its filters, its search, its sort and its page. The
// address is the only place they are; a change of one is a change of the address, and the list is read again.

import { untrack } from 'svelte';
import type { ListName, PageOf, RememberedFilters } from '@/ports';
import { queryParams, setQueryParam } from '@/utils';
import { firstVisit, fromAddress, toAddress } from '@/stubs/filters';
import type { Groups } from '../filters/conditions';

export interface Asked {
    groups: Groups;
    text: string;
    sort: { field: string; order: 'asc' | 'desc' };
    page: { size: number; number: number };
}

interface Kept {
    groups: Groups;
    text: string;
}

const isKept = (value: unknown): value is Kept => Array.isArray((value as Kept | null)?.groups);

export class ListState<T> {
    items = $state.raw<T[]>([]);
    total = $state(0);
    /** Whether a list was read at all, and whether one is being read now. */
    read = $state(false);
    loading = $state(true);
    /** Why the last read failed; `null` when it did not. */
    error = $state<string | null>(null);

    private readonly params: Record<string, string> = $derived.by(() => { void this.route(); return queryParams(); });
    private readonly given = $derived.by(() => fromAddress(this.name, this.params));
    /** What the address does not say is not known until it is written there. */
    private readonly said = $derived(this.given !== null || !!this.params.q);
    readonly groups: Groups = $derived(this.given?.groups ?? []);
    readonly text: string = $derived(this.params.q ?? '');
    readonly sort = $derived.by(() => ({ field: this.params.sortField || this.defaults.sort, order: (this.params.sortOrder === 'asc' ? 'asc' : 'desc') as 'asc' | 'desc' }));
    readonly size: number = $derived.by(() => +this.params.pageSize || this.defaults.size);
    readonly page: number = $derived(+this.params.pageNumber || 1);
    readonly pages: number = $derived(Math.max(1, Math.ceil(this.total / this.size)));

    private times = $state(0);

    constructor(
        private readonly route: () => any,
        private readonly name: ListName,
        private readonly defaults: { sort: string; size: number },
        private readonly filters: RememberedFilters,
        private readonly ask: (asked: Asked) => Promise<PageOf<T>>,
    ) {
        $effect(() => {
            if (this.said) {
                // A link's filters are the ones used last too: the way back from a page finds them (US-B64).
                const kept: Kept = { groups: this.groups, text: this.text };
                untrack(() => {
                    if (this.given === null || this.given.old) this.filter(kept.groups, kept.text, this.page);
                    else this.filters.remember(this.name, kept);
                });
                return;
            }
            untrack(() => {
                const kept = this.filters.recall(this.name);
                if (isKept(kept)) this.filter(kept.groups, kept.text ?? '', this.page);
                else this.filter(firstVisit(), '', this.page);
            });
        });

        let latest = 0;
        $effect(() => {
            if (!this.said) return;
            void this.times;
            const asked: Asked = { groups: this.groups, text: this.text, sort: this.sort, page: { size: this.size, number: this.page } };
            const mine = ++latest;
            untrack(() => { this.loading = true; });
            this.ask(asked).then(({ items, total }) => {
                if (mine !== latest) return;
                this.total = total;
                // A page past the last one opens the last (US-C11b).
                if (asked.page.number > this.pages) return this.turn(this.pages);
                this.items = items;
                this.read = true;
                this.error = null;
                this.loading = false;
            }).catch((error: unknown) => {
                if (mine !== latest) return;
                this.error = error instanceof Error ? error.message : String(error ?? '');
                this.loading = false;
            });
        });
    }

    /** Puts these conditions, and the search, in the address and in the browser, and opens the first page. */
    filter(groups: Groups, text: string = this.text, page = 1): void {
        this.filters.remember(this.name, { groups, text } satisfies Kept);
        const old = Object.fromEntries(Object.keys(this.params).filter(name => name.startsWith('filter')).map(name => [name, '']));
        setQueryParam({ ...old, filter: toAddress(groups), q: text, pageNumber: page === 1 ? '' : String(page) });
    }

    sortBy(field: string): void {
        setQueryParam({ sortField: field, sortOrder: this.sort.field === field && this.sort.order === 'desc' ? 'asc' : 'desc', pageNumber: '' });
    }

    resize(size: number): void {
        setQueryParam({ pageSize: String(size), pageNumber: '' });
    }

    turn(page: number): void {
        setQueryParam({ pageNumber: String(page) });
    }

    refresh(): void {
        this.times++;
    }
}
