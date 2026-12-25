<script lang="ts">
    import { Button } from '@/components/ui/button';

    let { what, error, again }: { what: string; error: string; again: () => void } = $props();
</script>

<div role="alert" class="px-4 py-16 text-center">
    <p class="font-medium">{what} could not be read</p>
    <p class="mt-2 text-sm wrap-anywhere text-muted-foreground">{error}</p>
    <Button class="mt-4" variant="outline" onclick={again}>Try again</Button>
</div>
