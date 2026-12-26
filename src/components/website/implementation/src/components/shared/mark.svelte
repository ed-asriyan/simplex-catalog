<script lang="ts">
    // The mark of an identity: a small picture made from it, so the servers of one identity have the same (US-B5).
    let { of, size = 20 }: { of: string; size?: number } = $props();

    let mark = $derived.by(() => {
        let hash = 2166136261;
        for (const char of of) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
        const next = () => {
            hash = Math.imul(hash ^ (hash >>> 15), 2246822507) >>> 0;
            hash = (hash ^ (hash >>> 13)) >>> 0;
            return hash;
        };
        const hue = next() % 360;
        const cells: [number, number][] = [];
        for (let y = 0; y < 5; y++) {
            for (let x = 0; x < 3; x++) {
                if (next() % 100 >= 55) continue;
                cells.push([x, y]);
                if (x < 2) cells.push([4 - x, y]);
            }
        }
        return { hue, cells };
    });
</script>

<svg width={size} height={size} viewBox="-1.5 -1.5 8 8" aria-hidden="true" class="mark shrink-0 rounded-full"
    style="background: oklch(var(--mark-ground) {mark.hue}); color: oklch(var(--mark-ink) {mark.hue})">
    {#each mark.cells as [x, y] (`${x} ${y}`)}<rect x={x - 0.02} y={y - 0.02} width="1.04" height="1.04" fill="currentColor" />{/each}
</svg>
