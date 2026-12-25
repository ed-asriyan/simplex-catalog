<script lang="ts">
    // The image of a bot or a relay, or the icon of its kind without one.
    import Bot from '@lucide/svelte/icons/bot';
    import Relay from '@lucide/svelte/icons/radio-tower';

    let { kind, photo, size = 20 }: { kind: 'bot' | 'relay'; photo: string | null; size?: number } = $props();

    let Icon = $derived(kind === 'bot' ? Bot : Relay);
    let broken: string | null = $state(null);
</script>

{#if photo && photo !== broken}
    <img class="shrink-0 rounded-full object-cover" style="width: {size}px; height: {size}px" src={photo} alt="" onerror={() => broken = photo} />
{:else}
    <span class="grid shrink-0 place-items-center rounded-full bg-muted text-muted-foreground" style="width: {size}px; height: {size}px">
        <Icon style="width: {size * 0.55}px; height: {size * 0.55}px" />
    </span>
{/if}
