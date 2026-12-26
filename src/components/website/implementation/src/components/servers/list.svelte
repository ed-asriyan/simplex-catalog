<script lang="ts">
    import { untrack } from 'svelte';
    import Copy from '@lucide/svelte/icons/copy';
    import InfoPage from '@lucide/svelte/icons/external-link';
    import type { Server, ServersSortField } from '@/ports';
    import { Button } from '@/components/ui/button';
    import { valueOf } from '@/store/result';
    import { useWebsite } from '@/store/website';
    import { find } from '@/stubs/filters';
    import { locationText } from '@/utils';
    import { condition, serverFields, type Condition } from '../filters/conditions';
    import { copyAddress } from '../shared/copy';
    import Hero from '../shared/hero.svelte';
    import { ListState } from '../shared/list-state.svelte';
    import Mark from '../shared/mark.svelte';
    import Status from '../shared/status.svelte';
    import TableList, { MIDDLE } from '../shared/table-list.svelte';
    import { addressOf, infoPageOf, shortHost } from './address';
    import BulkDialog from './bulk-dialog.svelte';
    import Labels from './labels.svelte';
    import LabelsMenu from './labels-menu.svelte';
    import WorldMap from './world-map.svelte';

    let { route } = $props();
    const { ports, labels, countries } = useWebsite();
    const { items: counted, allCountries, read } = countries;

    const listed = new ListState<Server>(() => route, 'servers', { sort: 'last_check', size: 50 }, ports.filters, async ({ groups, text, sort, page }) => {
        // STUB: every server is read, and `find` narrows them (src/stubs/filters.ts).
        const all = valueOf(await ports.servers.list({}, sort as { field: ServersSortField; order: 'asc' | 'desc' }, { size: Number.MAX_SAFE_INTEGER, number: 1 }));
        return find(all.items, groups, ports.labels.current(), text, page);
    });

    // A label set or cleared changes what a condition on the labels finds.
    let known = $labels;
    $effect(() => {
        if ($labels === known) return;
        known = $labels;
        untrack(() => {
            if (listed.groups.flat().some(({ field }) => field === 'label')) listed.refresh();
        });
    });

    let fields = $derived(serverFields($allCountries));

    const NETWORKS = ['TOR', 'YGGDRASIL', 'I2P'];
    let online = $derived($counted.filter(({ active }) => active > 0));
    const sum = (counts: { active: number }[]) => counts.reduce((total, { active }) => total + active, 0);

    /** Sets these conditions in every group, in place of those it has on their fields (US-B4, US-B24…US-B26). */
    const put = (...conditions: Condition[]) => {
        const ours = conditions.map(({ field }) => field);
        const groups = listed.groups.length > 0 ? listed.groups : [[]];
        listed.filter(groups.map(group => [...conditions, ...group.filter(({ field }) => !ours.includes(field))]));
    };
    const isOnline = condition('status', 'is', 'online');
    let counts = $derived([
        { n: $read ? sum(online) : null, name: 'online', choose: () => put(isOnline) },
        { n: !$read ? null : sum(online.filter(({ country }) => country === 'TOR')), name: 'on Tor', choose: () => put(isOnline, condition('location', 'is', 'tor')) },
        { n: !$read ? null : online.filter(({ country }) => country && !NETWORKS.includes(country)).length, name: 'countries', choose: () => put(isOnline, condition('location', 'not', 'tor', 'yggdrasil', 'i2p')) },
    ]);

    // Those ticked are on the page: another one, or other rows on it, has none (US-B34).
    let picked = $state.raw(new Set<string>());
    let asked = $derived(JSON.stringify([listed.groups, listed.sort, listed.size, listed.page]));
    $effect(() => {
        void asked;
        picked = new Set();
    });
    let walked = $state.raw<Server[]>([]);
    let walking = $state(false);
</script>

<Hero title="Servers" kind="server" how="How to deploy your own server?" {counts} add={address => ports.adding.addServer(address)} onadded={() => { listed.refresh(); countries.load(); }}>
    {#snippet text()}Community-run <a class="underline underline-offset-4" href="https://simplex.chat/docs/server.html#overview" target="_blank" rel="noopener noreferrer">SMP</a> and <a class="underline underline-offset-4" href="https://simplex.chat/docs/xftp-server.html#overview" target="_blank" rel="noopener noreferrer">XFTP</a> servers. Anyone can add one anonymously, and each is checked every 12 hours.{/snippet}
    {#snippet picture()}<WorldMap countries={$counted} choose={country => put(isOnline, condition('location', 'is', country.toLowerCase()))} />{/snippet}
</Hero>

<TableList list="servers" noun="server" state={listed} {fields} first={{ id: 'host', name: 'Server', class: 'w-[28%]' }}
    own={[{ id: 'protocol', name: 'Type', room: MIDDLE }, { id: 'country', name: 'Location' }]} status="status" sizes={[5, 10, 20, 50, 100]}
    nameOf={server => server.host} {picked} pick={next => picked = next}>
    {#snippet lead(server)}<Mark of={server.identity} />{/snippet}
    {#snippet name(server)}
        <span class="flex items-center gap-1">
            <a class="truncate rounded-sm font-medium underline-offset-4 max-lg:max-w-48 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50" href="/#/servers/{encodeURIComponent(server.uuid)}" title={server.host}>{shortHost(server)}</a>
            {#if server.infoPageAvailable}
                <Button variant="ghost" size="icon-xs" class="text-muted-foreground" href={infoPageOf(server)} target="_blank" rel="noopener noreferrer" aria-label="Open info page" title="Open info page"><InfoPage /></Button>
            {/if}
            <Button variant="ghost" size="icon-xs" class="on-row text-muted-foreground" aria-label="Copy address" title="Copy address" onclick={() => copyAddress(ports.copying, addressOf(server))}><Copy /></Button>
        </span>
    {/snippet}
    {#snippet cell(server, id)}{#if id === 'protocol'}<span class="text-muted-foreground">{server.protocol.toUpperCase()}</span>{:else}{locationText(server.country)}{/if}{/snippet}
    {#snippet tail(server)}<Labels uuid={server.uuid} />{/snippet}
    {#snippet card(server)}
        <div class="flex items-center gap-2 font-medium"><Mark of={server.identity} /><a class="truncate" href="/#/servers/{encodeURIComponent(server.uuid)}">{shortHost(server)}</a></div>
        <div class="mt-1 flex flex-wrap gap-x-3 gap-y-1"><Status status={server.status} /><span class="text-muted-foreground">{server.protocol.toUpperCase()}</span><span>{locationText(server.country)}</span></div>
    {/snippet}
    {#snippet bulk(chosen)}
        <span title={chosen.length < 2 ? 'Select 2 or more servers' : undefined}><Button size="sm" class="max-md:h-11" variant="secondary" disabled={chosen.length < 2} onclick={() => { walked = chosen; walking = true; }}>Bulk mode ({chosen.length})</Button></span>
        <Button size="sm" class="max-md:h-11" variant="ghost" onclick={() => picked = new Set()}>Deselect</Button>
    {/snippet}
    {#snippet menu()}<LabelsMenu />{/snippet}
</TableList>

<BulkDialog bind:open={walking} servers={walked} />
