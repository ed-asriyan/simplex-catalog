<script lang="ts">
    // When a server, a bot or a relay was online and when offline in the last 90 days, and nothing else of it.
    import { Button } from '@/components/ui/button';
    import { convertUTCDateToLocalDate } from '@/utils';
    import Status from './status.svelte';
    import Tile from './tile.svelte';

    /** Its checks, the oldest first. */
    let { checks }: { checks: { status: boolean; createdAt: Date }[] } = $props();

    const DAYS = 90;
    const FEW = 6;
    let all = $state(false);

    const dayOf = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const timeOf = (date: Date) => date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    let first = $derived.by(() => {
        const day = new Date();
        day.setHours(0, 0, 0, 0);
        day.setDate(day.getDate() - DAYS + 1);
        return day;
    });
    let dated = $derived(checks.map(({ status, createdAt }) => ({ status, at: convertUTCDateToLocalDate(createdAt) })));
    let days = $derived.by(() => {
        const found = new Map<string, { online: number; checks: number }>();
        for (const { status, at } of dated) {
            const day = found.get(dayOf(at)) ?? { online: 0, checks: 0 };
            found.set(dayOf(at), { online: day.online + (status ? 1 : 0), checks: day.checks + 1 });
        }
        return Array.from({ length: DAYS }, (_, i) => {
            const day = new Date(first);
            day.setDate(day.getDate() + i);
            const { online, checks } = found.get(dayOf(day)) ?? { online: 0, checks: 0 };
            const state = checks === 0 ? 'none' : online === checks ? 'online' : online === 0 ? 'offline' : 'partly';
            return { day: dayOf(day), state } as const;
        });
    });
    let changes = $derived(dated.filter(({ status, at }, i) => status !== dated[i - 1]?.status && at >= first).reverse());

    const words = { none: 'no check', online: 'online', offline: 'offline', partly: 'offline for a part of the day' };
    const quiet = 'color-mix(in oklab, var(--success) 45%, var(--card))';
    const colours = { none: 'var(--land)', online: quiet, offline: 'var(--destructive)', partly: `linear-gradient(to top, var(--destructive) 50%, ${quiet} 0)` };
    let bad = $derived(days.filter(({ state }) => state === 'offline' || state === 'partly').length);
</script>

<Tile>
    <h2 class="font-medium">Availability history</h2>
    {#if checks.length === 0}
        <p class="mt-4 text-sm text-muted-foreground">No availability data yet.</p>
    {:else}
        <div class="mt-4 flex h-9 gap-px sm:gap-0.5" role="img" aria-label="The last 90 days, {bad === 0 ? 'none of them' : `${bad} of them`} with an offline check">
            {#each days as { day, state }, i (day)}
                <span class="flex-1 rounded-[2px] {i < DAYS / 2 ? 'max-sm:hidden' : ''}" title="{day}: {words[state]}" style="background: {colours[state]}"></span>
            {/each}
        </div>
        <div class="mt-2 flex justify-between text-xs text-muted-foreground"><span class="max-sm:hidden">90 days ago</span><span class="sm:hidden">45 days ago</span><span>Today</span></div>
        {#if changes.length > 0}
            <table class="mt-6 w-full text-sm">
                <thead><tr class="border-b text-left text-muted-foreground"><th class="w-64 py-2 pr-6 font-normal max-sm:w-auto">Changed</th><th class="py-2 font-normal">Status</th></tr></thead>
                <tbody>
                    {#each all ? changes : changes.slice(0, FEW) as { status, at } (at.getTime())}
                        <tr class="h-11 border-b border-row-line"><td class="pr-6 whitespace-nowrap">{dayOf(at)} <span class="text-muted-foreground">{timeOf(at)}</span></td><td><Status {status} /></td></tr>
                    {/each}
                </tbody>
            </table>
        {/if}
        {#if changes.length > FEW && !all}<Button variant="ghost" class="mt-2 -ml-2.5 text-muted-foreground max-md:h-11" onclick={() => all = true}>Show all {changes.length}</Button>{/if}
    {/if}
</Tile>
