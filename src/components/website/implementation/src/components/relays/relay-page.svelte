<script lang="ts">
    import Copy from '@lucide/svelte/icons/copy';
    import type { Relay, RelayCheck } from '@/ports';
    import { Button } from '@/components/ui/button';
    import { readAll, valueOf } from '@/store/result';
    import { useWebsite } from '@/store/website';
    import { idInAddress } from '@/utils';
    import Ago from '../shared/ago.svelte';
    import { copyAddress } from '../shared/copy';
    import Detail, { FACT } from '../shared/detail.svelte';
    import Face from '../shared/face.svelte';
    import Failed from '../shared/failed.svelte';
    import History from '../shared/history.svelte';
    import Loading from '../shared/loading.svelte';
    import Missing from '../shared/missing.svelte';
    import Status from '../shared/status.svelte';
    import Tile from '../shared/tile.svelte';

    let { route } = $props();
    const { ports } = useWebsite();
    let uuid = $derived.by(() => {
        void route;
        return idInAddress();
    });

    let times = $state(0);
    const read = async (uuid: string): Promise<{ relay: Relay; checks: RelayCheck[] } | null> => {
        const [relay, checks] = await Promise.all([
            ports.relays.relay(uuid).then(valueOf),
            readAll(page => ports.relays.checks([uuid], page)).then(valueOf),
        ]);
        return relay && { relay, checks };
    };
    let reading = $derived.by(() => {
        void times;
        return uuid === null ? Promise.resolve(null) : read(uuid);
    });
</script>

{#await reading}
    <Loading />
{:then found}
    {#if !found}
        <Missing kind="relay" />
    {:else}
        {@const { relay, checks } = found}
        <Detail list="Relays" of={relay} title={relay.name || '—'} address={relay.url ?? ''}>
            {#snippet face()}<Face kind="relay" photo={relay.photo} size={56} />{/snippet}
            {#snippet line()}<Status status={relay.status} />{#if relay.lastCheck}<span class="text-muted-foreground">Checked <Ago date={relay.lastCheck} /></span>{/if}{/snippet}
            {#snippet actions()}<Button size="lg" class="max-md:h-11" onclick={() => copyAddress(ports.copying, relay.url ?? '')}><Copy />Copy address</Button>{/snippet}
            {#snippet facts()}
                <div class={FACT}><dt>Address</dt><dd class="wrap-anywhere">{relay.url}</dd></div>
                <div class={FACT}><dt>Added</dt><dd><Ago date={relay.createdAt} /></dd></div>
            {/snippet}
        </Detail>
        <History {checks} />
    {/if}
{:catch error}
    <Tile><Failed what="The relay" error={error.message} again={() => times++} /></Tile>
{/await}
