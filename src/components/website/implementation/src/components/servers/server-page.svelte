<script lang="ts">
    import Copy from '@lucide/svelte/icons/copy';
    import InfoPage from '@lucide/svelte/icons/external-link';
    import type { Server, ServerCheck } from '@/ports';
    import { Button } from '@/components/ui/button';
    import { toAddress } from '@/logic/filters';
    import { readAll, valueOf } from '@/store/result';
    import { useWebsite } from '@/store/website';
    import { idInAddress, locationText } from '@/utils';
    import { condition } from '../filters/conditions';
    import Ago from '../shared/ago.svelte';
    import { copyAddress } from '../shared/copy';
    import Detail, { FACT } from '../shared/detail.svelte';
    import Failed from '../shared/failed.svelte';
    import History from '../shared/history.svelte';
    import Loading from '../shared/loading.svelte';
    import Mark from '../shared/mark.svelte';
    import Missing from '../shared/missing.svelte';
    import Status from '../shared/status.svelte';
    import Tile from '../shared/tile.svelte';
    import { addressOf, hostOf, infoPageOf, shortHost } from './address';
    import ComplaintsAddress from './complaints-address.svelte';
    import Labels from './labels.svelte';

    let { route } = $props();
    const { ports } = useWebsite();
    let uuid = $derived.by(() => {
        void route;
        return idInAddress();
    });

    let times = $state(0);
    const read = async (uuid: string): Promise<{ server: Server; checks: ServerCheck[]; others: number } | null> => {
        const server = valueOf(await ports.servers.server(uuid));
        if (!server) return null;
        const [checks, others] = await Promise.all([
            readAll(page => ports.servers.checks([uuid], page)).then(valueOf),
            ports.servers.othersWithIdentity(server).then(valueOf),
        ]);
        return { server, checks, others };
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
        <Missing kind="server" />
    {:else}
        {@const { server, checks, others } = found}
        <Detail list="Servers" of={server} title={shortHost(server)} hover={hostOf(server)} address={addressOf(server)}>
            {#snippet face()}<Mark of={server.identity} size={48} />{/snippet}
            {#snippet line()}<Status status={server.status} /><span>{server.protocol.toUpperCase()}</span>{/snippet}
            {#snippet actions()}
                <Button size="lg" class="max-md:h-11" onclick={() => copyAddress(ports.copying, addressOf(server))}><Copy />Copy address</Button>
                <Labels uuid={server.uuid} words />
            {/snippet}
            {#snippet facts()}
                <div class={FACT}><dt>Location</dt><dd>{#if server.country}{locationText(server.country)}{:else}<span class="text-muted-foreground">Not known yet</span>{/if}</dd></div>
                <div class={FACT}><dt>Info page</dt><dd>
                    {#if server.infoPageAvailable}<a class="inline-flex max-w-full items-center gap-1.5 underline underline-offset-4" href={infoPageOf(server)} target="_blank" rel="noopener noreferrer"><span class="truncate">{infoPageOf(server)}</span><InfoPage class="size-3.5 shrink-0" /></a>
                    {:else}<span class="text-muted-foreground">None</span>{/if}
                </dd></div>
                <div class={FACT}><dt>Identity</dt><dd class="wrap-anywhere">{server.identity}
                    {#if others > 0}<a class="mt-1 block w-fit underline underline-offset-4" href="/#/servers?filter={encodeURIComponent(toAddress([[condition('identity', 'contains', server.identity)]]))}">{others === 1 ? 'There is' : 'There are'} {others} more {others === 1 ? 'server' : 'servers'} with this identity</a>{/if}
                </dd></div>
                <div class={FACT}><dt>Checked</dt><dd>{#if server.lastCheck}<Ago date={server.lastCheck} />{:else}<span class="text-muted-foreground">Not checked yet</span>{/if}</dd></div>
                <div class={FACT}><dt>Added</dt><dd><Ago date={server.createdAt} /></dd></div>
                <div class={FACT}><dt>Complaints address</dt><dd class="min-w-0"><ComplaintsAddress address={server.complaintsAddress} /></dd></div>
            {/snippet}
        </Detail>
        <History {checks} />
    {/if}
{:catch error}
    <Tile><Failed what="The server" error={error.message} again={() => times++} /></Tile>
{/await}
