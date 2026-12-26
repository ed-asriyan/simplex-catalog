<script lang="ts">
    import { Button } from '@/components/ui/button';
    import { heading } from './arriving';
    import Tile from './tile.svelte';

    let { kind }: { kind: 'server' | 'bot' | 'relay' } = $props();
    let name = $derived(kind[0].toUpperCase() + kind.slice(1));
</script>

<svelte:head><title>{name} not found · SimpleX Catalog</title></svelte:head>

<Tile class="py-16! text-center">
    <h1 use:heading class="text-2xl font-semibold">{name} not found</h1>
    <Button class="mt-6" variant="outline" href="/#/{kind}s">All {kind}s</Button>
</Tile>
