<script lang="ts">
    // A tile of a page (design/DESIGN.md, *Layout*); none is in another.
    import type { Snippet } from 'svelte';
    import * as Card from '@/components/ui/card';

    let { class: extra = '', children }: { class?: string; children: Snippet } = $props();
</script>

<Card.Root class="block overflow-visible px-4 py-5 text-base sm:p-6 {extra}">{@render children()}</Card.Root>
