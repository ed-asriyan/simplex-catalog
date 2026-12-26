<script lang="ts">
    import { Button } from '@/components/ui/button';

    // `still`: what was read before stays under it.
    let { what, error, again, still = false }: { what: string; error: string; again: () => void; still?: boolean } = $props();
</script>

<div role="alert" class={still ? 'mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border px-4 py-2 text-sm' : 'px-4 py-16 text-center'}>
    <p class="font-medium">{what} could not be read</p>
    {#if error}<p class="{still ? '' : 'mt-2'} text-sm wrap-anywhere text-muted-foreground">{error}</p>{/if}
    <Button class="{still ? 'ml-auto' : 'mt-4'} max-md:h-11" variant="outline" onclick={again}>Try again</Button>
</div>
