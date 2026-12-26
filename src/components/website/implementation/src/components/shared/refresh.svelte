<script lang="ts">
    import Icon from '@lucide/svelte/icons/refresh-cw';
    import { Button } from '@/components/ui/button';

    let { loading, refresh }: { loading: boolean; refresh: () => void } = $props();
</script>

<Button variant="ghost" size="icon" class="max-md:size-11" aria-label="Refresh" title="Refresh" onclick={refresh}><Icon class={loading ? 'animate-spin' : ''} /></Button>
