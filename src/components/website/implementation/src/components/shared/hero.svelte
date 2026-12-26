<script lang="ts">
    // The first tile of a list page: what the list is, its counts and its main button.
    import type { Snippet } from 'svelte';
    import Plus from '@lucide/svelte/icons/plus';
    import type { Result } from '@/ports';
    import { Button } from '@/components/ui/button';
    import AddDialog from './add-dialog.svelte';
    import { heading } from './arriving';
    import Tile from './tile.svelte';

    interface Props {
        title: string;
        kind: 'server' | 'bot' | 'relay';
        how: string;
        counts: { n: number | null; name: string; choose: () => void }[];
        add: (address: string) => Promise<Result<void>>;
        onadded: () => void;
        text: Snippet;
        picture?: Snippet;
    }

    let { title, kind, how, counts, add, onadded, text, picture }: Props = $props();
    let adding = $state(false);
</script>

<svelte:head><title>{title} · SimpleX Catalog</title></svelte:head>

<Tile class="sm:py-8!">
    <div class="grid items-center gap-x-12 gap-y-6 {picture ? 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]' : ''}">
        <div class={picture ? '' : 'flex flex-wrap items-end justify-between gap-x-12 gap-y-6'}>
            <div>
                <h1 use:heading class="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
                <p class="mt-3 max-w-prose text-muted-foreground">{@render text()}</p>
                <div class="mt-6 flex gap-8">
                    {#each counts as { n, name, choose } (name)}
                        <button type="button" class="rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&:hover_span]:underline" onclick={choose}>
                            <b class="block text-2xl font-semibold tabular-nums">{n ?? '–'}</b>
                            <span class="text-sm text-muted-foreground underline-offset-4">{name}</span>
                        </button>
                    {/each}
                </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 {picture ? 'mt-6' : 'sm:flex-row-reverse'}">
                <Button size="lg" class="max-md:h-11" onclick={() => adding = true}><Plus />Add {kind}</Button>
                <Button size="lg" variant="link" class="text-muted-foreground px-1 max-md:h-11 max-md:-ml-1" href="/#/faq">{how}</Button>
            </div>
        </div>
        {@render picture?.()}
    </div>
</Tile>
<AddDialog bind:open={adding} {kind} {add} {onadded} />
