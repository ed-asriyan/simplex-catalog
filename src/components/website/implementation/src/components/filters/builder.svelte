<script lang="ts">
    // The conditions a list is narrowed by (epic E).
    import Filter from '@lucide/svelte/icons/list-filter';
    import Plus from '@lucide/svelte/icons/plus';
    import Remove from '@lucide/svelte/icons/x';
    import { Button } from '@/components/ui/button';
    import { askedText, valueText, type Condition, type Field, type Groups } from './conditions';
    import Picker from './picker.svelte';
    import Saved from './saved.svelte';
    import type { ListName } from '@/ports';

    let { list, fields, groups, change }: { list: ListName; fields: Field[]; groups: Groups; change: (groups: Groups) => void } = $props();

    // What was pressed may be gone once the conditions change: the focus goes to the one that did, or to the next.
    let box = $state<HTMLElement>();
    let next: number | null = null;
    $effect(() => {
        void groups;
        if (next === null) return;
        const conditions = box?.querySelectorAll<HTMLElement>('[data-condition]') ?? [];
        (conditions[Math.min(next, conditions.length - 1)] ?? box?.querySelector('button'))?.focus();
        next = null;
    });
    const placeOf = (at: number, place: number) => groups.slice(0, at).flat().length + place;

    const add = (at: number, condition: Condition) => {
        next = placeOf(at, groups[at]?.length ?? 0);
        change(at < groups.length ? groups.map((group, i) => i === at ? [...group, condition] : group) : [...groups, [condition]]);
    };
    const put = (at: number, place: number, condition: Condition) =>
        change(groups.map((group, i) => i === at ? group.map((old, j) => j === place ? condition : old) : group));
    const remove = (at: number, place: number) => {
        next = placeOf(at, place);
        change(groups.map((group, i) => i === at ? group.filter((_, j) => j !== place) : group).filter(group => group.length > 0));
    };
</script>

<div class="flex flex-col gap-2" role="group" aria-label="Filters" bind:this={box}>
    {#each groups as group, at (at)}
        {#if at > 0}<div class="flex items-center gap-3 text-xs font-medium text-muted-foreground"><span>or</span><span class="h-px flex-1 bg-border"></span></div>{/if}
        <div class="flex flex-wrap items-center gap-1.5">
            {#each group as condition, place (place)}
                {@const field = fields.find(({ id }) => id === condition.field)}
                {#if field}
                    {#if place > 0}<span class="text-xs text-muted-foreground">and</span>{/if}
                    <div class="inline-flex h-8 max-w-full items-center rounded-lg border bg-card text-sm max-md:h-11 dark:bg-input/30">
                        <Picker {fields} value={condition} apply={changed => put(at, place, changed)}>
                            {#snippet trigger(props)}
                                <button {...props} type="button" data-condition class="flex h-full min-w-0 items-center gap-1.5 rounded-l-lg pr-1.5 pl-2.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
                                    <span class="whitespace-nowrap">{field.name}</span>
                                    <span class="whitespace-nowrap text-muted-foreground">{askedText(field, condition)}</span>
                                    {#if condition.asked !== 'nodata'}<span class="truncate font-medium">{valueText(field, condition)}</span>{/if}
                                </button>
                            {/snippet}
                        </Picker>
                        <button type="button" class="flex h-full items-center rounded-r-lg px-1.5 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 max-md:px-3.5"
                            aria-label="Remove {field.name} filter" title="Remove {field.name} filter" onclick={() => remove(at, place)}><Remove class="size-3.5" /></button>
                    </div>
                {/if}
            {/each}
            <Picker {fields} apply={condition => add(at, condition)}>
                {#snippet trigger(props)}<Button {...props} variant="ghost" class="text-muted-foreground max-md:h-11"><Plus />And</Button>{/snippet}
            </Picker>
            {#if at === groups.length - 1}
                <Picker {fields} apply={condition => add(groups.length, condition)}>
                    {#snippet trigger(props)}<Button {...props} variant="ghost" class="text-muted-foreground max-md:h-11"><Plus />Or</Button>{/snippet}
                </Picker>
                <div class="flex flex-wrap items-center gap-1.5 sm:ml-auto">
                    <Button variant="ghost" class="text-muted-foreground max-md:h-11" onclick={() => { next = 0; change([]); }}>Clear all</Button>
                    <Saved {list} {groups} {change} />
                </div>
            {/if}
        </div>
    {:else}
        <div class="flex flex-wrap items-center gap-1.5">
            <Picker {fields} apply={condition => add(0, condition)}>
                {#snippet trigger(props)}<Button {...props} variant="outline" class="max-md:h-11"><Filter />Add filter</Button>{/snippet}
            </Picker>
            <Saved {list} {groups} {change} />
        </div>
    {/each}
</div>
