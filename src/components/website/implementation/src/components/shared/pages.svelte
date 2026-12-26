<script lang="ts">
    import Left from '@lucide/svelte/icons/chevron-left';
    import Right from '@lucide/svelte/icons/chevron-right';
    import { Button } from '@/components/ui/button';

    let { page, pages, turn }: { page: number; pages: number; turn: (page: number) => void } = $props();
</script>

<div class="ml-auto flex items-center gap-2">
    <span class="text-sm text-muted-foreground tabular-nums">Page {page} of {pages}</span>
    <Button variant="outline" size="icon-sm" class="max-md:size-11" aria-label="Previous page" title="Previous page" disabled={page <= 1} onclick={() => turn(page - 1)}><Left /></Button>
    <Button variant="outline" size="icon-sm" class="max-md:size-11" aria-label="Next page" title="Next page" disabled={page >= pages} onclick={() => turn(page + 1)}><Right /></Button>
</div>
