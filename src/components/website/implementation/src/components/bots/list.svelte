<script lang="ts">
    import Search from '@lucide/svelte/icons/search';
    import type { Bot, BotsSortField } from '@/ports';
    import { Button } from '@/components/ui/button';
    import { Input } from '@/components/ui/input';
    import * as Item from '@/components/ui/item';
    import { Skeleton } from '@/components/ui/skeleton';
    import { readAll, valueOf } from '@/store/result';
    import { useWebsite } from '@/store/website';
    import { find } from '@/stubs/filters';
    import { botFields, condition } from '../filters/conditions';
    import Builder from '../filters/builder.svelte';
    import Ago from '../shared/ago.svelte';
    import Face from '../shared/face.svelte';
    import Failed from '../shared/failed.svelte';
    import Hero from '../shared/hero.svelte';
    import { ListState } from '../shared/list-state.svelte';
    import Pages from '../shared/pages.svelte';
    import { keepPlace } from '../shared/place.svelte';
    import Refresh from '../shared/refresh.svelte';
    import Status from '../shared/status.svelte';
    import Tile from '../shared/tile.svelte';

    let { route } = $props();
    const { ports } = useWebsite();

    // STUB: every bot is read, `find` narrows them, and they are counted from what was read.
    let all = $state.raw<Bot[] | null>(null);
    const listed = new ListState<Bot>(() => route, 'bots', { sort: 'lastCheck', size: 12 }, ports.filters, async ({ groups, text, sort, page }) => {
        all = valueOf(await readAll(part => ports.bots.list({}, sort as { field: BotsSortField; order: 'asc' | 'desc' }, part)));
        return find(all, groups, {}, text, page);
    });

    let tile = $state<HTMLElement | null>(null);
    keepPlace('bots', () => listed, () => tile ?? undefined);

    let counts = $derived([
        { n: all && all.filter(({ status }) => status).length, name: 'online', choose: () => listed.filter([[condition('status', 'is', 'online')]]) },
        { n: all && all.length, name: 'in all', choose: () => listed.filter([]) },
    ]);

    // The search applies a moment after the visitor stops typing (US-C6).
    let typed: string | null = $state(null);
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const search = (text: string) => {
        typed = text;
        clearTimeout(waiting);
        waiting = setTimeout(() => {
            listed.filter(listed.groups, text.trim());
            typed = null;
        }, 500);
    };
    const clear = () => {
        clearTimeout(waiting);
        typed = null;
        listed.filter([], '');
    };
    const open = (event: MouseEvent, bot: Bot) => {
        if (!(event.target as Element).closest('a, button')) location.hash = `/bots/${encodeURIComponent(bot.uuid)}`;
    };
</script>

<Hero title="Bots" kind="bot" how="How to create your own bot?" {counts} add={address => ports.adding.addBot(address)} onadded={() => {}}>
    {#snippet text()}Community-run SimpleX bots. Anyone can add one anonymously, and each is checked every 12 hours.{/snippet}
</Hero>

<Tile bind:ref={tile}>
    <div class="relative mb-3 max-w-md">
        <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" class="pl-8 max-md:h-11" placeholder="Search" aria-label="Search" value={typed ?? listed.text} oninput={event => search(event.currentTarget.value)} />
    </div>
    <Builder fields={botFields} groups={listed.groups} change={groups => listed.filter(groups)} />

    <div class="mt-6 flex min-h-8 items-center pb-2">
        {#if listed.read}<span class="text-sm" role="status"><b class="font-medium tabular-nums">{listed.total}</b> bot{listed.total === 1 ? '' : 's'}</span>{/if}
        <div class="-mr-2 ml-auto"><Refresh loading={listed.loading} refresh={() => listed.refresh()} /></div>
    </div>

    {#if listed.error !== null}<Failed what="The bots" error={listed.error} still={listed.read} again={() => listed.refresh()} />{/if}
    {#if !listed.read && listed.error !== null}<!-- nothing was read yet -->
    {:else if !listed.read}
        <div role="status" aria-label="Loading" class="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">{#each { length: 6 } as _, i (i)}<Skeleton class="h-34 w-full" />{/each}</div>
    {:else if listed.items.length === 0}
        <div class="px-4 py-16 text-center">
            <p class="font-medium">No bots match</p>
            <Button class="mt-4 max-md:h-11" variant="outline" onclick={clear}>Clear search and filters</Button>
        </div>
    {:else}
        <ul class="grid gap-3 transition-opacity sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 {listed.loading ? 'opacity-60' : ''}" aria-busy={listed.loading}>
            {#each listed.items as bot (bot.uuid)}
                <!-- The name in it is the link a keyboard opens it with. -->
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
                <Item.Root variant="outline" class="cursor-pointer content-between gap-3 p-4 hover:bg-row-active" onclick={event => open(event, bot)}>
                    {#snippet child({ props })}
                        <li {...props}>
                            <Item.Media><Face kind="bot" photo={bot.photo} size={40} /></Item.Media>
                            <Item.Content class="min-w-0 self-start">
                                <div class="flex items-baseline justify-between gap-3">
                                    <a class="truncate rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50" href="/#/bots/{encodeURIComponent(bot.uuid)}">{bot.name}</a>
                                    {#if bot.status === false}<Status status={bot.status} />{/if}
                                </div>
                                <Item.Description class={bot.description ? 'text-foreground' : ''}>{bot.description || 'No description'}</Item.Description>
                            </Item.Content>
                            <Item.Footer>
                                <span class="text-muted-foreground">{#if bot.lastCheck}Checked <Ago date={bot.lastCheck} />{/if}</span>
                                <Button size="sm" class="max-md:h-11 max-md:px-4" variant="outline" href={bot.address} target="_blank" rel="noopener noreferrer">Visit</Button>
                            </Item.Footer>
                        </li>
                    {/snippet}
                </Item.Root>
            {/each}
        </ul>
        <div class="mt-6 flex"><Pages page={listed.page} pages={listed.pages} turn={page => listed.turn(page)} /></div>
    {/if}
</Tile>
