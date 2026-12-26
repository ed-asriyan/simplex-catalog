<script lang="ts">
    // A tile of a page (design/DESIGN.md, *Layout*); none is in another.
    import type { Snippet } from 'svelte';
    import * as Card from '@/components/ui/card';

    let { class: extra = '', children, ref = $bindable(null) }: { class?: string; children: Snippet; ref?: HTMLElement | null } = $props();
</script>

<Card.Root bind:ref tabindex={-1} class="block scroll-mt-18 outline-none overflow-visible px-4 py-5 text-base sm:p-6 {extra}">{@render children()}</Card.Root>
