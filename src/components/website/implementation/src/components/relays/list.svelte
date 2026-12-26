<script lang="ts">
    import Copy from '@lucide/svelte/icons/copy';
    import type { Relay, RelaysSortField } from '@/ports';
    import { Button } from '@/components/ui/button';
    import { readAll, valueOf } from '@/store/result';
    import { useWebsite } from '@/store/website';
    import { find } from '@/stubs/filters';
    import { condition, relayFields } from '../filters/conditions';
    import { copyAddress } from '../shared/copy';
    import Face from '../shared/face.svelte';
    import Hero from '../shared/hero.svelte';
    import { ListState } from '../shared/list-state.svelte';
    import Status from '../shared/status.svelte';
    import TableList, { MIDDLE } from '../shared/table-list.svelte';

    let { route } = $props();
    const { ports } = useWebsite();

    // STUB: every relay is read, `find` narrows them, and they are counted from what was read.
    let all = $state.raw<Relay[] | null>(null);
    const listed = new ListState<Relay>(() => route, 'relays', { sort: 'last_check', size: 50 }, ports.filters, async ({ groups, text, sort, page }) => {
        all = valueOf(await readAll(part => ports.relays.list({}, sort as { field: RelaysSortField; order: 'asc' | 'desc' }, part)));
        return find(all, groups, {}, text, page);
    });

    let counts = $derived([
        { n: all && all.filter(({ status }) => status).length, name: 'online', choose: () => listed.filter([[condition('status', 'is', 'online')]]) },
        { n: all && all.length, name: 'in all', choose: () => listed.filter([]) },
    ]);

    const LONG = 40;
    const short = (address = '') => address.length > LONG ? `${address.slice(0, LONG)}…` : address;
    const nameOf = (relay: Relay) => relay.name || '—';
</script>

{#snippet copy(relay: Relay, extra: string)}
    <Button variant="ghost" size="icon-xs" class="text-muted-foreground {extra}" aria-label="Copy address" title="Copy address" onclick={() => copyAddress(ports.copying, relay.url ?? '')}><Copy /></Button>
{/snippet}

<Hero title="Relays" kind="relay" how="How to deploy your own relay?" {counts} add={address => ports.adding.addRelay(address)} onadded={() => listed.refresh()}>
    {#snippet text()}Community-run SimpleX relays. Anyone can add one anonymously, and each is checked every 12 hours.{/snippet}
</Hero>

<TableList list="relays" noun="relay" state={listed} fields={relayFields} first={{ id: 'name', name: 'Name' }} own={[{ id: 'url', name: 'Address', room: MIDDLE }]} status="is_online" sizes={[10, 20, 50, 100]} {nameOf}>
    {#snippet lead(relay)}<Face kind="relay" photo={relay.photo} />{/snippet}
    {#snippet name(relay)}<a class="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50" href="/#/relays/{encodeURIComponent(relay.uuid)}">{nameOf(relay)}</a>{/snippet}
    {#snippet cell(relay)}<span class="flex items-center gap-1 text-muted-foreground"><span title={relay.url}>{short(relay.url)}</span>{@render copy(relay, 'on-row')}</span>{/snippet}
    {#snippet card(relay)}
        <div class="flex items-center gap-2 font-medium"><Face kind="relay" photo={relay.photo} /><a class="truncate" href="/#/relays/{encodeURIComponent(relay.uuid)}">{nameOf(relay)}</a><span class="ml-auto">{@render copy(relay, 'size-11 -my-3')}</span></div>
        <div class="mt-1"><Status status={relay.status} /></div>
    {/snippet}
</TableList>
