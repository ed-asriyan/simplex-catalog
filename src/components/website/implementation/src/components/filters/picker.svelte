<script lang="ts">
    // What opens to add a condition, its field first, or to change one (US-E2…US-E7).
    import { tick, type Snippet } from 'svelte';
    import Back from '@lucide/svelte/icons/arrow-left';
    import Check from '@lucide/svelte/icons/check';
    import Next from '@lucide/svelte/icons/chevron-right';
    import { Button } from '@/components/ui/button';
    import * as Command from '@/components/ui/command';
    import { Input } from '@/components/ui/input';
    import * as Popover from '@/components/ui/popover';
    import * as ToggleGroup from '@/components/ui/toggle-group';
    import { ASKED, condition, isWhole, type Condition, type Field } from './conditions';

    interface Props {
        fields: Field[];
        /** The condition to change; without one, one is added. */
        value?: Condition;
        apply: (condition: Condition) => void;
        trigger: Snippet<[Record<string, unknown>]>;
    }

    let { fields, value, apply, trigger }: Props = $props();

    let open = $state(false);
    let draft = $state<Condition | null>(null);
    /** What is typed in the search over a field's values. */
    let wanted = $state('');
    let field = $derived(draft && fields.find(({ id }) => id === draft?.field));
    let groups = $derived([...new Set(fields.map(({ group }) => group))]);
    let whole = $derived(!!field && !!draft && isWhole(field, draft));

    // Its side is chosen once, when it opens, so it stays where it is when what is in it changes.
    const id = $props.id();
    const TALL = 440;
    const WIDTH = 288;
    let side = $state<'top' | 'bottom'>('bottom');
    let shift = $state(0);
    const place = () => {
        const box = document.getElementById(id)?.getBoundingClientRect();
        if (!box) return;
        side = innerHeight - box.bottom < TALL && box.top - 56 > innerHeight - box.bottom ? 'top' : 'bottom';
        shift = Math.min(0, innerWidth - 8 - (box.left + WIDTH));
    };

    let editor = $state<HTMLElement>();
    const start = (opened: boolean) => {
        if (opened) place();
        wanted = '';
        if (opened) draft = value ? { ...value, values: [...value.values] } : null;
    };
    const choose = ({ id, kind }: Field) => {
        wanted = '';
        draft = condition(id, ASKED[kind][0].id);
        void tick().then(() => editor?.querySelector<HTMLElement>('input, [role=checkbox], [role=radio]')?.focus());
    };
    const flip = (option: string) => {
        if (draft) draft.values = draft.values.includes(option) ? draft.values.filter(chosen => chosen !== option) : [...draft.values, option];
    };
    const done = () => {
        if (!draft || !whole) return;
        open = false;
        apply({ ...draft, values: draft.asked === 'nodata' ? [] : draft.values.map(chosen => chosen.trim()) });
    };
    const enter = (event: KeyboardEvent) => {
        if (event.key !== 'Enter') return;
        // Applying moves the focus to the condition's button, which the same Enter would press.
        event.preventDefault();
        done();
    };
</script>

<Popover.Root bind:open onOpenChange={start}>
    <Popover.Trigger {id}>{#snippet child({ props })}{@render trigger(props)}{/snippet}</Popover.Trigger>
    <Popover.Content align="start" {side} alignOffset={shift} avoidCollisions={false} class="w-72 gap-0 p-0" aria-label={field ? field.name : 'Fields'}>
        {#if !draft || !field}
            <Command.Root>
                <Command.Input placeholder="Filter by…" aria-label="Filter by…" />
                <Command.List class="max-h-80">
                    <Command.Empty>No such field.</Command.Empty>
                    {#each groups as group (group)}
                        <Command.Group heading={group}>
                            {#each fields.filter(field => field.group === group) as field (field.id)}
                                <Command.Item value={field.name} onSelect={() => choose(field)} class="max-md:min-h-11 [&>svg:last-child]:hidden">
                                    {field.name}<Next class="ml-auto text-muted-foreground" />
                                </Command.Item>
                            {/each}
                        </Command.Group>
                    {/each}
                </Command.List>
            </Command.Root>
        {:else}
            <div class="flex items-center gap-1 border-b p-2">
                {#if !value}
                    <Button variant="ghost" size="icon-sm" class="max-md:size-11" aria-label="Back to fields" title="Back to fields" onclick={() => draft = null}><Back /></Button>
                {/if}
                <span class="px-1 text-sm font-medium">{field.name}</span>
            </div>
            {#if ASKED[field.kind].length > 1}
                <div class="p-2">
                    <ToggleGroup.Root type="single" variant="outline" size="sm" spacing={0} class="w-full" aria-label="What is asked"
                        value={draft.asked} onValueChange={(asked: string) => { if (asked && draft) draft.asked = asked; }}>
                        {#each ASKED[field.kind] as { id, name } (id)}<ToggleGroup.Item value={id} class="flex-1 max-md:h-11">{name}</ToggleGroup.Item>{/each}
                    </ToggleGroup.Root>
                </div>
            {/if}
            <div bind:this={editor}>
            {#if field.kind === 'one-of'}
                {@const options = field.options ?? []}
                {@const matching = options.filter(({ label }) => label.toLowerCase().includes(wanted.trim().toLowerCase()))}
                <div class="border-t">
                    {#if options.length > 6}<div class="p-2 pb-0"><Input type="search" placeholder="Search…" aria-label="Search…" bind:value={wanted} /></div>{/if}
                    <div role="group" aria-label={field.name} class="max-h-56 overflow-y-auto p-1">
                        {#each matching as { value: option, label, mark } (option)}
                            {@const chosen = draft.values.includes(option)}
                            <button type="button" role="checkbox" aria-checked={chosen} aria-label={label} onclick={() => flip(option)}
                                class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset max-md:min-h-11">
                                <span class="grid size-4 shrink-0 place-items-center rounded-[4px] border {chosen ? 'border-primary bg-primary text-primary-foreground' : 'border-ring'}">{#if chosen}<Check class="size-3.5" />{/if}</span>
                                {#if mark}<span aria-hidden="true">{mark}</span>{/if}{label}
                            </button>
                        {:else}<p class="py-4 text-center text-sm">Nothing found.</p>{/each}
                    </div>
                </div>
            {:else if field.kind === 'yes-no'}
                <div class="p-2">
                    <ToggleGroup.Root type="single" variant="outline" size="sm" spacing={0} class="w-full" aria-label={field.name}
                        value={draft.values[0] ?? ''} onValueChange={(chosen: string) => { if (chosen && draft) draft.values = [chosen]; }}>
                        {#each field.options ?? [] as { value: option, label } (option)}<ToggleGroup.Item value={option} class="flex-1 max-md:h-11">{label}</ToggleGroup.Item>{/each}
                    </ToggleGroup.Root>
                </div>
            {:else if draft.asked !== 'nodata'}
                <div class="flex items-center gap-2 px-2 pb-2">
                    <!-- svelte-ignore a11y_autofocus -->
                    <Input autofocus aria-label={field.name} type={field.kind === 'text' ? 'text' : 'number'} min="0" max={field.kind === 'percent' ? 100 : undefined} placeholder={field.hint}
                        value={draft.values[0] ?? ''} oninput={event => { if (draft) draft.values = [event.currentTarget.value]; }}
                        onkeydown={enter} />
                    {#if field.kind !== 'text'}
                        <span class="text-sm whitespace-nowrap text-muted-foreground">{field.kind === 'percent' ? '%' : draft.asked === 'older' ? 'days ago' : 'days'}</span>
                    {/if}
                </div>
            {/if}
            </div>
            <div class="flex justify-end border-t p-2"><Button size="sm" class="max-md:h-11" disabled={!whole} onclick={done}>Apply</Button></div>
        {/if}
    </Popover.Content>
</Popover.Root>
