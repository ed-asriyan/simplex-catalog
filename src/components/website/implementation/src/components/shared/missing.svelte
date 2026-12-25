<script lang="ts">
    import { Button } from '@/components/ui/button';
    import Tile from './tile.svelte';

    let { kind }: { kind: 'server' | 'bot' | 'relay' } = $props();
</script>

<Tile class="py-16! text-center">
    <h1 class="text-2xl font-semibold">{kind[0].toUpperCase()}{kind.slice(1)} not found</h1>
    <Button class="mt-6" variant="outline" href="/#/{kind}s">All {kind}s</Button>
</Tile>
