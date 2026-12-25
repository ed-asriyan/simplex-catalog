<script lang="ts">
    // An uptime, 0 to 1: red below 90%, and grey, in a table, when there is nothing to see in it.
    let { share, quiet = true }: { share: number | null; quiet?: boolean } = $props();
    let percent = $derived(share === null ? null : Math.round(share * 100));
</script>

<span class="tabular-nums {percent !== null && percent < 90 ? 'text-destructive' : quiet && (percent === null || percent === 100) ? 'text-muted-foreground' : ''}">{percent === null ? 'N/A' : `${percent}%`}</span>
