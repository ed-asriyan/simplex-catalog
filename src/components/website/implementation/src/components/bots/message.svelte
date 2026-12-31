<!-- What a bot wrote, formatted as SimpleX shows it (US-C12). Its links are not `<a href>`: a middle click or
     the browser's menu would open one past the question (US-C37). -->
<script lang="ts">
    import { addressOf, blocksOf, type Span } from '@/logic/message';

    let { text }: { text: string } = $props();

    /** The browser's own question, then a new tab (US-C37, US-C35, US-C36). */
    function open(url: string) {
        if (window.confirm(`Open ${addressOf(url)}?`)) window.open(url, '_blank', 'noopener,noreferrer');
    }
    // The second click of a double click, and a drag that selects the link's text, ask nothing.
    function clicked(event: MouseEvent, url: string) {
        if (event.detail <= 1 && !window.getSelection()?.toString()) open(url);
    }
</script>

{#snippet line(spans: Span[])}{#each spans as span}{#if span.kind === 'link'}<span
    role="link" tabindex="0" class="cursor-pointer underline underline-offset-2"
    onclick={event => clicked(event, span.url)} onkeydown={event => event.key === 'Enter' && !event.repeat && open(span.url)}
>{span.text}</span>{:else if span.kind === 'bold'}<strong class="font-semibold">{span.text}</strong>{:else if span.kind === 'italic'}<em>{span.text}</em>{:else if span.kind === 'strike'}<s>{span.text}</s>{:else if span.kind === 'code'}<code class="font-mono text-sm">{span.text}</code>{:else}{span.text}{/if}{/each}{/snippet}

<div class="space-y-3 wrap-anywhere">
    {#each blocksOf(text) as block}
        {#if block.kind === 'paragraph'}
            <p class="whitespace-pre-wrap">{@render line(block.spans)}</p>
        {:else if block.kind === 'heading'}
            <h3 class="font-semibold">{@render line(block.spans)}</h3>
        {:else if block.kind === 'quote'}
            <blockquote class="border-l-2 border-ring pl-3 whitespace-pre-wrap text-muted-foreground">{@render line(block.spans)}</blockquote>
        {:else if block.kind === 'code'}
            <pre class="font-mono text-sm whitespace-pre-wrap"><code>{block.text}</code></pre>
        {:else if block.kind === 'list'}
            <svelte:element this={block.ordered ? 'ol' : 'ul'} start={block.ordered ? block.start : undefined} class="pl-5 {block.ordered ? 'list-decimal' : 'list-disc'}">
                {#each block.items as item}<li>{@render line(item)}</li>{/each}
            </svelte:element>
        {/if}
    {/each}
</div>
