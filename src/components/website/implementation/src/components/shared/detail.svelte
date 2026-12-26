<script lang="ts" module>
    export const FACT = 'grid gap-x-4 gap-y-1 border-t border-row-line py-2.5 sm:grid-cols-[9.5rem_minmax(0,1fr)] [&_dt]:text-muted-foreground';
</script>

<script lang="ts">
    // The first tile of the page of one server, bot or relay.
    import type { Snippet } from 'svelte';
    import Left from '@lucide/svelte/icons/arrow-left';
    import { Button } from '@/components/ui/button';
    import type { ListName } from '@/ports';
    import { heading, wayBack } from './arriving';
    import Qr from './qr.svelte';
    import Tile from './tile.svelte';
    import Uptimes from './uptimes.svelte';

    interface Props {
        list: 'Servers' | 'Bots' | 'Relays';
        of: { uptime7: number | null; uptime30: number | null; uptime90: number | null };
        title: string;
        hover?: string;
        address: string;
        face: Snippet;
        line: Snippet;
        actions: Snippet;
        facts: Snippet;
    }

    let { list, of, title, hover, address, face, line, actions, facts }: Props = $props();
</script>

<svelte:head><title>{title} · SimpleX Catalog</title></svelte:head>

<Tile class="sm:py-8!">
    <Button variant="ghost" href={wayBack(list.toLowerCase() as ListName)} class="-mt-3 mb-4 -ml-2.5 text-muted-foreground max-md:h-11"><Left />{list}</Button>
    <div class="grid gap-x-12 gap-y-8 md:grid-cols-[minmax(0,1fr)_13rem]">
        <div>
            <div class="flex items-center gap-4">
                {@render face()}
                <div class="min-w-0">
                    <h1 use:heading class="text-2xl font-semibold tracking-tight wrap-anywhere sm:text-3xl" title={hover}>{title}</h1>
                    <div class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">{@render line()}</div>
                </div>
            </div>
            <div class="mt-6 flex flex-wrap gap-2">{@render actions()}</div>
            <h2 class="mt-8 mb-2 text-sm text-muted-foreground">Uptime</h2>
            <Uptimes {of} />
            <dl class="mt-8 text-sm">{@render facts()}</dl>
        </div>
        <figure class="max-md:mx-auto max-md:w-56"><Qr {address} /><figcaption class="mt-2 text-center text-sm text-muted-foreground">Scan it in SimpleX</figcaption></figure>
    </div>
</Tile>
