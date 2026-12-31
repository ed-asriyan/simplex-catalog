<script lang="ts" module>
    export interface Column {
        /** The sort of the list it is sorted by, and its name among those hidden. */
        id: string;
        name: string;
        /** Its name in **Columns**, when its title is short. */
        long?: string;
        class?: string;
        /** Where it is left out for want of room: the classes of its title and its cells. */
        room?: string;
    }

    export const WIDE = 'max-lg:hidden';
    export const MIDDLE = 'max-[1024px]:hidden';

    const uptime = (days: number, name: string, extra = '', room = ''): Column => ({ id: `uptime${days}`, name, long: `Uptime ${days}d`, class: `text-right ${extra}`, room });
    const UPTIMES: Column[] = [uptime(7, 'Uptime 7d', '', WIDE), uptime(30, '30d', 'lg:w-14'), uptime(90, '90d', 'w-14', WIDE)];
</script>

<script lang="ts" generics="T extends Bot | Relay | Server">
    // The second tile of the servers' and the relays' pages: the filters, the count, the table, and its pages.
    import type { Snippet } from 'svelte';
    import Up from '@lucide/svelte/icons/arrow-up';
    import Down from '@lucide/svelte/icons/arrow-down';
    import Columns from '@lucide/svelte/icons/columns-3';
    import type { Bot, Relay, Server, TableName } from '@/ports';
    import { Button } from '@/components/ui/button';
    import { Checkbox } from '@/components/ui/checkbox';
    import * as Menu from '@/components/ui/dropdown-menu';
    import * as Select from '@/components/ui/select';
    import { Skeleton } from '@/components/ui/skeleton';
    import * as Table from '@/components/ui/table';
    import { useWebsite } from '@/store/website';
    import type { Field } from '../filters/conditions';
    import Builder from '../filters/builder.svelte';
    import Ago from './ago.svelte';
    import Failed from './failed.svelte';
    import type { ListState } from './list-state.svelte';
    import Pages from './pages.svelte';
    import { keepPlace } from './place.svelte';
    import Percent from './percent.svelte';
    import Refresh from './refresh.svelte';
    import Status from './status.svelte';
    import Tile from './tile.svelte';

    interface Props {
        list: TableName;
        noun: string;
        state: ListState<T>;
        fields: Field[];
        /** The column a row is known by, which always shows. */
        first: Column;
        own: Column[];
        /** The sort of the status, which the lists name differently. */
        status: string;
        sizes: number[];
        nameOf: (item: T) => string;
        /** The ticked ones; without it, none can be. */
        picked?: Set<string>;
        pick?: (picked: Set<string>) => void;
        lead: Snippet<[T]>;
        name: Snippet<[T]>;
        cell: Snippet<[T, string]>;
        tail?: Snippet<[T]>;
        card: Snippet<[T]>;
        bulk?: Snippet<[T[]]>;
    }

    let { list, noun, state: listed, fields, first, own, status, sizes, nameOf, picked, pick, lead, name, cell, tail, card, bulk }: Props = $props();
    const { ports: { appearance }, replaced } = useWebsite();

    let columns: Column[] = $derived([
        ...own, { id: status, name: 'Status' }, ...UPTIMES, { id: 'last_check', name: 'Checked', class: 'pl-8', room: MIDDLE }, { id: 'created_at', name: 'Added', room: WIDE },
    ]);
    let hideable = $derived(tail ? [...columns, { id: 'labels', name: 'Labels' }] : columns);
    // A table is of one list as long as it is there.
    // svelte-ignore state_referenced_locally
    let hidden = $state.raw(new Set(appearance.hiddenColumns(list)));
    $effect(() => {
        void $replaced;
        hidden = new Set(appearance.hiddenColumns(list));
    });
    let shown = $derived(columns.filter(({ id }) => !hidden.has(id)));
    const show = (id: string, on: boolean) => {
        hidden = new Set(on ? [...hidden].filter(other => other !== id) : [...hidden, id]);
        appearance.hideColumns(list, [...hidden]);
    };

    let rows = $derived(listed.items);
    let chosen = $derived(rows.filter(({ uuid }) => picked?.has(uuid)));
    const tick = (uuids: string[], on: boolean) => {
        const next = new Set(picked);
        for (const uuid of uuids) {
            if (on) next.add(uuid);
            else next.delete(uuid);
        }
        pick?.(next);
    };
    const open = (event: MouseEvent, item: T) => {
        if (!(event.target as Element).closest('a, button')) location.hash = `/${list}/${encodeURIComponent(item.uuid)}`;
    };
    let tile = $state<HTMLElement | null>(null);
    // svelte-ignore state_referenced_locally
    keepPlace(list, () => listed, () => tile ?? undefined);
    let empty = $derived(listed.read && rows.length === 0);
</script>

{#snippet head(column: Column)}
    {@const sorted = listed.sort.field === column.id}
    <Table.Head class="{column.class ?? ''} {column.room ?? ''}" aria-sort={sorted ? (listed.sort.order === 'desc' ? 'descending' : 'ascending') : undefined}>
        <button type="button" class="inline-flex items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 {sorted ? 'text-foreground' : 'text-muted-foreground'}"
            title={column.long} onclick={() => listed.sortBy(column.id)}>
            {#if column.id === 'uptime30'}<span class="lg:hidden">{column.long}</span><span class="max-lg:hidden">{column.name}</span>{:else}{column.name}{/if}{#if sorted}{#if listed.sort.order === 'desc'}<Down class="size-3.5" />{:else}<Up class="size-3.5" />{/if}{/if}
        </button>
    </Table.Head>
{/snippet}

<Tile bind:ref={tile}>
    <Builder {list} {fields} groups={listed.groups} change={groups => listed.filter(groups)} />

    <div class="mt-6 flex flex-wrap items-center gap-2 pb-2">
        {#if listed.read}<span class="text-sm" role="status"><b class="font-medium tabular-nums">{listed.total}</b> {noun}{listed.total === 1 ? '' : 's'}</span>{/if}
        {#if chosen.length > 0}{@render bulk?.(chosen)}{/if}
        <div class="ml-auto -mr-2 flex items-center gap-1">
            <Refresh loading={listed.loading} refresh={() => listed.refresh()} />
            <Menu.Root>
                <Menu.Trigger>{#snippet child({ props })}<Button {...props} variant="ghost" class="max-md:hidden"><Columns />Columns</Button>{/snippet}</Menu.Trigger>
                <Menu.Content align="end" class="w-44">
                    {#each hideable as { id, name, long } (id)}
                        <Menu.CheckboxItem closeOnSelect={false} bind:checked={() => !hidden.has(id), on => show(id, on)}>{long ?? name}</Menu.CheckboxItem>
                    {/each}
                </Menu.Content>
            </Menu.Root>
        </div>
    </div>

    {#if listed.error !== null}<Failed what="The {noun}s" error={listed.error} still={listed.read} again={() => listed.refresh()} />{/if}
    {#if !listed.read && listed.error !== null}<!-- nothing was read yet -->
    {:else if !listed.read}
        <div role="status" aria-label="Loading" class="grid gap-3 border-t pt-3">{#each { length: 8 } as _, i (i)}<Skeleton class="h-8 w-full" />{/each}</div>
    {:else if empty}
        <div class="px-4 py-16 text-center">
            <p class="font-medium">No {noun}s match these filters</p>
            {#if listed.groups.length > 0}<Button class="mt-4 max-md:h-11" variant="outline" onclick={() => listed.filter([])}>Clear all filters</Button>{/if}
        </div>
    {:else}
        <div class="transition-opacity {listed.loading ? 'opacity-60' : ''}" aria-busy={listed.loading}>
            <div class="max-md:hidden">
                <Table.Root class="catalog">
                    <Table.Header>
                        <Table.Row class="hover:bg-transparent">
                            <Table.Head class="w-9 pl-0">
                                {#if picked}<span class="grid size-5 place-items-center"><Checkbox aria-label="Select every {noun} on the page" checked={chosen.length === rows.length} indeterminate={chosen.length > 0 && chosen.length < rows.length}
                                    onCheckedChange={() => tick(rows.map(({ uuid }) => uuid), chosen.length < rows.length)} /></span>{/if}
                            </Table.Head>
                            {@render head(first)}
                            {#each shown as column (column.id)}{@render head(column)}{/each}
                            {#if tail && !hidden.has('labels')}<Table.Head class="w-20 pr-0 text-right text-muted-foreground">Labels</Table.Head>{/if}
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {#each rows as item (item.uuid)}
                            <Table.Row class="cursor-pointer" data-state={picked?.has(item.uuid) ? 'selected' : undefined} onclick={event => open(event, item)}>
                                <Table.Cell class="py-1 pl-0">
                                    {#if picked}
                                        <span class="pick relative grid size-5 place-items-center {chosen.length > 0 ? 'any' : ''}">
                                            {@render lead(item)}
                                            <Checkbox class="absolute" aria-label="Select {nameOf(item)}" checked={picked.has(item.uuid)} onCheckedChange={on => tick([item.uuid], on === true)} />
                                        </span>
                                    {:else}{@render lead(item)}{/if}
                                </Table.Cell>
                                <Table.Cell class="py-1">{@render name(item)}</Table.Cell>
                                {#each shown as { id, room = '' } (id)}
                                    {#if id === status}<Table.Cell class="py-1"><Status status={item.status} /></Table.Cell>
                                    {:else if id === 'uptime7' || id === 'uptime30' || id === 'uptime90'}<Table.Cell class="py-1 text-right {room}"><Percent share={item[id]} /></Table.Cell>
                                    {:else if id === 'last_check'}<Table.Cell class="py-1 pl-8 text-muted-foreground {room}">{#if item.lastCheck}<Ago date={item.lastCheck} />{/if}</Table.Cell>
                                    {:else if id === 'created_at'}<Table.Cell class="py-1 text-muted-foreground {room}"><Ago date={item.createdAt} /></Table.Cell>
                                    {:else}<Table.Cell class="py-1 {room}">{@render cell(item, id)}</Table.Cell>{/if}
                                {/each}
                                {#if tail && !hidden.has('labels')}<Table.Cell class="py-1 pr-0 text-right">{@render tail(item)}</Table.Cell>{/if}
                            </Table.Row>
                        {/each}
                    </Table.Body>
                </Table.Root>
            </div>
            <ul class="divide-y divide-row-line border-t md:hidden">
                {#each rows as item (item.uuid)}
                    <!-- The name in it is the link a keyboard opens it with. -->
                    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
                    <li class="flex cursor-pointer items-start gap-3 py-3" onclick={event => open(event, item)}>
                        {#if picked}<Checkbox class="mt-1 after:-inset-[15px]!" aria-label="Select {nameOf(item)}" checked={picked.has(item.uuid)} onCheckedChange={on => tick([item.uuid], on === true)} />{/if}
                        <div class="min-w-0 flex-1 text-sm">
                            {@render card(item)}
                            <div class="mt-1 text-muted-foreground">30d <Percent share={item.uptime30} />{#if item.lastCheck}{' · '}checked <Ago date={item.lastCheck} />{/if}</div>
                        </div>
                        {@render tail?.(item)}
                    </li>
                {/each}
            </ul>
        </div>
    {/if}

    {#if listed.read}
        <div class="mt-4 flex items-center gap-2 text-sm">
            <Select.Root type="single" bind:value={() => String(listed.size), size => listed.resize(+size)}>
                <Select.Trigger size="sm" class="max-md:h-11!" aria-label="Page size">{listed.size} per page</Select.Trigger>
                <Select.Content>{#each sizes as size (size)}<Select.Item value={String(size)} label={String(size)} />{/each}</Select.Content>
            </Select.Root>
            <Pages page={listed.page} pages={listed.pages} turn={page => listed.turn(page)} />
        </div>
    {/if}
</Tile>
