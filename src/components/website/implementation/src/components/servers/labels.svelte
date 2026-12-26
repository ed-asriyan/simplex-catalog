<script lang="ts">
    // The visitor's labels of a server (US-B30): icons in a row, words on the server's page.
    import Check from '@lucide/svelte/icons/check';
    import Ban from '@lucide/svelte/icons/ban';
    import { Button } from '@/components/ui/button';
    import { useWebsite } from '@/store/website';

    let { uuid, words = false }: { uuid: string; words?: boolean } = $props();
    const { labels } = useWebsite();

    const all = [
        { id: 'added', icon: Check, set: 'Added', unset: 'Mark as added' },
        { id: 'ignored', icon: Ban, set: 'Ignored', unset: 'Mark as ignored' },
    ];
</script>

<span class="inline-flex {words ? 'gap-2' : ''}">
    {#each all as { id, icon: Icon, set, unset } (id)}
        {@const on = !!$labels[id]?.includes(uuid)}
        <Button variant={on ? 'secondary' : words ? 'outline' : 'ghost'} size={words ? 'lg' : 'icon-sm'} aria-label={on ? set : unset} title={on ? set : unset}
            class="{words ? 'max-md:h-11' : 'max-md:size-11'} {on || words ? '' : 'on-row text-muted-foreground'}" onclick={() => labels.toggle(uuid, id)}>
            <Icon />{#if words}{on ? set : unset}{/if}
        </Button>
    {/each}
</span>
