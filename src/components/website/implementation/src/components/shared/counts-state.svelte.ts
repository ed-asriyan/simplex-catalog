// How many a list has online and in all, for the counts beside its title (US-C1, US-D1): read when the page opens, and
// again whenever its list is asked to be read anew.

import type { ListCounts, Result } from '@/ports';

export class CountsState {
    /** `null` until they are read; the last ones read when they cannot be. */
    counts = $state.raw<ListCounts | null>(null);

    constructor(refreshed: () => number, read: () => Promise<Result<ListCounts>>) {
        let latest = 0;
        $effect(() => {
            void refreshed();
            const mine = ++latest;
            read().then(counts => {
                if (mine !== latest) return;
                if (counts.ok) this.counts = counts.value;
                else console.error('The list could not be counted:', counts.error);
            });
        });
    }
}
