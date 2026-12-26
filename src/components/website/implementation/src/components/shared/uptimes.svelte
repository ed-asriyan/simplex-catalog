<script lang="ts">
    import Percent from './percent.svelte';

    let { of }: { of: { uptime7: number | null; uptime30: number | null; uptime90: number | null } } = $props();
</script>

<dl class="flex gap-8">
    {#each [[of.uptime7, '7 days'], [of.uptime30, '30 days'], [of.uptime90, '90 days']] as const as [share, period] (period)}
        <div class="flex flex-col-reverse">
            <dt class="text-sm text-muted-foreground">{period}</dt>
            <dd class="text-2xl font-semibold"><Percent {share} quiet={false} /></dd>
        </div>
    {/each}
</dl>
