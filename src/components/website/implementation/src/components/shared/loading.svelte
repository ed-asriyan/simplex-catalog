<script lang="ts">
    // The page of one thing while it is read: grey shapes of what is to come.
    import { Skeleton } from '@/components/ui/skeleton';
    import Tile from './tile.svelte';
</script>

<Tile>
    <div role="status" aria-label="Loading" class="grid gap-4">
        <Skeleton class="h-6 w-24" />
        <div class="flex items-center gap-4"><Skeleton class="size-12 rounded-full" /><Skeleton class="h-9 w-72 max-w-full" /></div>
        <Skeleton class="h-9 w-56" />
        <Skeleton class="h-40 w-full" />
    </div>
</Tile>
