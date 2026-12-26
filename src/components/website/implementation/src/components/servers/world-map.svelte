<script lang="ts">
    // The countries with servers online, the more of them the darker (US-B2…US-B4).
    import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from 'd3';
    import { numericToAlpha2 } from 'i18n-iso-countries';
    import { feature } from 'topojson-client';
    import type { CountryCount } from '@/ports';
    import { useWebsite } from '@/store/website';
    import { count, countryCodeToName, locationText } from '@/utils';

    let { countries, choose }: { countries: CountryCount[]; choose: (country: string) => void } = $props();
    const { ports } = useWebsite();

    const WIDTH = 620;
    const HEIGHT = 300;
    const ANTARCTICA = '010';

    interface Shape { d: string; code: string }
    let shapes = $state.raw<Shape[]>([]);
    let failed = $state(false);

    const draw = async () => {
        const world = await ports.world.countries();
        if (!world.ok) throw new Error(world.error);
        const { features } = feature(world.value as any, world.value.objects.countries as any) as unknown as { features: { id?: string }[] };
        const drawn = features.filter(({ id }) => id !== ANTARCTICA);
        const path = geoPath(geoNaturalEarth1().fitSize([WIDTH, HEIGHT], { type: 'FeatureCollection', features: drawn } as unknown as GeoPermissibleObjects));
        shapes = drawn.map(shape => ({ d: path(shape as unknown as GeoPermissibleObjects) ?? '', code: (shape.id && numericToAlpha2(shape.id)) || '' }));
    };
    draw().catch((error: unknown) => {
        console.error('Error loading map data:', error);
        failed = true;
    });

    let online = $derived(new Map(countries.filter(({ active }) => active > 0).map(({ country, active }) => [country.toUpperCase(), active])));
    let most = $derived(Math.max(1, ...countries.filter(({ country }) => country.length === 2).map(({ active }) => active)));

    let box = $state<HTMLDivElement>();
    let hovered = $state<{ code: string; x: number; y: number } | null>(null);
    const hover = (event: PointerEvent, code: string) => {
        if (!box) return;
        const { left, top, width } = box.getBoundingClientRect();
        hovered = { code, x: Math.min(event.clientX - left, width - 150), y: event.clientY - top };
    };
</script>

<div class="relative" bind:this={box}>
    <svg viewBox="0 0 {WIDTH} {HEIGHT}" class="block w-full" role="group" aria-label="Servers online by country">
        {#each shapes as { d, code }, i (i)}
            {@const n = online.get(code)}
            {#if n}
                <path {d} role="button" tabindex="0" aria-label="{countryCodeToName(code)}, {count(n, 'server')}" class="cursor-pointer outline-none hover:opacity-80 focus-visible:stroke-foreground" stroke="var(--card)" stroke-width="0.6"
                    fill="color-mix(in oklab, var(--map) {35 + (65 * n) / most}%, var(--land))"
                    onpointermove={event => hover(event, code)} onpointerleave={() => hovered = null} onclick={() => choose(code)}
                    onkeydown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(code); } }} />
            {:else}
                <path {d} fill="var(--land)" stroke="var(--card)" stroke-width="0.6" />
            {/if}
        {/each}
        {#if failed}<text x={WIDTH / 2} y={HEIGHT / 2} text-anchor="middle" fill="var(--muted-foreground)" font-size="14">Error loading map data.</text>{/if}
    </svg>
    {#if hovered}
        <div class="pointer-events-none absolute z-10 rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background" role="tooltip" style="left: {hovered.x + 12}px; top: {hovered.y + 12}px">
            {locationText(hovered.code)} · {count(online.get(hovered.code) ?? 0, 'server')}
        </div>
    {/if}
</div>
