<script lang="ts">
    let { status }: { status: boolean | null } = $props();
</script>

<span class="inline-flex items-center gap-1.5 {status === false ? 'font-medium text-destructive' : 'text-muted-foreground'}">
    <span class="size-1.5 rounded-full {status === true ? 'bg-success' : 'bg-current'}"></span>{status === true ? 'Online' : status === false ? 'Offline' : 'Unknown'}
</span>
