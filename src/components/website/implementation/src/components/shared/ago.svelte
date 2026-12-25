<script lang="ts">
    // A time relative to now, the exact one on hover.
    import { ago, exact } from '@/utils';

    let { date }: { date: Date } = $props();
</script>

<time datetime={date.toISOString()} title={exact(date)}>{ago(date)}</time>
