<script lang="ts">
    // A list's quick filters: its saved filters in a row, one click from being the list's conditions, and saving,
    // ordering, renaming, replacing and deleting them (US-E12…US-E22).
    //
    // A filter is dragged by its name: by a mouse at once, by a finger after holding it, so that a swipe over the
    // filters still scrolls the page. Its menu moves it too, for a keyboard.
    import More from '@lucide/svelte/icons/ellipsis';
    import Add from '@lucide/svelte/icons/plus';
    import Save from '@lucide/svelte/icons/save';
    import { tick } from 'svelte';
    import { toast } from 'svelte-sonner';
    import type { ListName } from '@/ports';
    import { Button } from '@/components/ui/button';
    import * as Dialog from '@/components/ui/dialog';
    import * as Menu from '@/components/ui/dropdown-menu';
    import { Input } from '@/components/ui/input';
    import type { Groups } from './conditions';
    import { same, savedStub, type Saved } from './saved-stub.svelte';

    let { list, groups, change }: { list: ListName; groups: Groups; change: (groups: Groups) => void } = $props();

    type Asked = { what: 'save' } | { what: 'rename' | 'replace' | 'delete'; saved: Saved };

    let all = $derived(savedStub.list(list));
    /** Whether the list's conditions are not yet saved under any name. */
    let unsaved = $derived(groups.length > 0 && !all.some(saved => same(saved.groups, groups)));
    let open = $state(false);
    /** What the dialog asks; it stays while the dialog closes, so what it reads does not change. */
    let asked = $state.raw<Asked>({ what: 'save' });
    let name = $state('');
    let error = $state('');

    let box = $state<HTMLElement>();
    /** The filter whose chip has the focus once the dialog is closed. */
    let at = '';
    const ask = (next: Asked) => {
        asked = next;
        name = next.what === 'rename' ? next.saved.name : '';
        error = '';
        at = next.what === 'save' ? '' : next.saved.name;
        open = true;
    };
    // What opened the dialog may be gone by now: the focus goes to the chip it was about, or to what is next to it.
    const back = async (event: Event) => {
        event.preventDefault();
        await tick();
        const chips = [...box?.querySelectorAll<HTMLElement>('[data-chip]') ?? []];
        const next = chips.find(chip => chip.dataset.chip === at) ?? chips[0]
            ?? box?.parentElement?.querySelector<HTMLElement>('[aria-label="Filters"] button');
        next?.focus();
    };
    const take = (saved: Saved) => change(saved.groups.map(group => group.map(({ field, asked, values }) => ({ field, asked, values: [...values] }))));

    const named = (event: SubmitEvent) => {
        event.preventDefault();
        const to = name.trim();
        if (!to || (asked.what !== 'save' && asked.what !== 'rename')) return;
        if (savedStub.taken(list, to, asked.what === 'rename' ? asked.saved : undefined)) {
            error = 'A filter with this name already exists';
            return;
        }
        if (asked.what === 'save') savedStub.save(list, to, groups);
        else savedStub.rename(list, asked.saved, to);
        at = to;
        open = false;
        toast.success(asked.what === 'save' ? 'Filter saved' : 'Filter renamed');
    };
    const replace = () => {
        if (asked.what !== 'replace') return;
        savedStub.replace(list, asked.saved, groups);
        open = false;
        toast.success('Filter replaced');
    };
    const remove = () => {
        if (asked.what !== 'delete') return;
        savedStub.remove(list, asked.saved);
        open = false;
        toast.success('Filter deleted');
    };

    // Dragging a chip to another place among them.
    const HOLD = 350;
    const SLIP = 6;
    let dragged = $state<string | null>(null);
    let pressed: { name: string; x: number; y: number; touch: boolean } | null = null;
    let holding: ReturnType<typeof setTimeout> | undefined;
    /** Whether the press that ends was a drag, so its click takes no filter. */
    let moved = false;

    const press = (event: PointerEvent, name: string) => {
        if (event.button !== 0) return;
        moved = false;
        pressed = { name, x: event.clientX, y: event.clientY, touch: event.pointerType !== 'mouse' };
        if (pressed.touch) holding = setTimeout(() => { dragged = name; moved = true; }, HOLD);
    };
    const drag = (event: PointerEvent) => {
        if (!pressed) return;
        if (dragged === null) {
            if (Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < SLIP) return;
            // A finger that moves before it has held is scrolling.
            if (pressed.touch) return drop();
            dragged = pressed.name;
            moved = true;
        }
        const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-place]');
        if (!over || !box?.contains(over)) return;
        const from = all.findIndex(saved => saved.name === dragged);
        const to = Number(over.dataset.place);
        if (from < 0 || to === from) return;
        // Past the middle of one in the same row, or chips of different widths would swap back and forth.
        const there = over.getBoundingClientRect();
        const here = box.querySelector(`[data-place="${from}"]`)?.getBoundingClientRect();
        if (here && Math.abs(here.top - there.top) < there.height / 2
            && (to > from ? event.clientX < there.left + there.width / 2 : event.clientX > there.left + there.width / 2)) return;
        savedStub.move(list, dragged, to);
    };
    const drop = () => {
        clearTimeout(holding);
        pressed = null;
        dragged = null;
    };
    // The page does not scroll under a finger that is dragging; the listener must not be passive to stop it.
    $effect(() => {
        const stay = (event: TouchEvent) => { if (dragged !== null) event.preventDefault(); };
        addEventListener('touchmove', stay, { passive: false });
        return () => removeEventListener('touchmove', stay);
    });

    const ICON = 'flex h-full items-center px-1.5 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 max-md:px-3';
</script>

<svelte:window onpointermove={drag} onpointerup={drop} onpointercancel={drop} />

<div bind:this={box}>
    {#if all.length > 0 || unsaved}
        <div class="mb-3 flex flex-wrap items-center gap-1.5 border-b pb-3" role="group" aria-label="Quick filters">
            {#each all as saved, place (saved.name)}
                {@const current = same(saved.groups, groups)}
                <div data-place={place} class="inline-flex h-8 max-w-full items-center rounded-lg border text-sm max-md:h-11 {current ? 'border-ring bg-muted font-medium' : 'bg-card dark:bg-input/30'} {dragged === saved.name ? 'border-ring opacity-60' : ''}">
                    <button type="button" data-chip={saved.name} aria-pressed={current} title={saved.name} onclick={() => { if (!moved) take(saved); moved = false; }}
                        onpointerdown={event => press(event, saved.name)} oncontextmenu={event => { if (pressed?.touch) event.preventDefault(); }}
                        class="h-full min-w-0 truncate rounded-l-lg pr-1.5 pl-2.5 outline-none select-none [-webkit-touch-callout:none] {dragged === saved.name ? 'cursor-grabbing' : ''} hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">{saved.name}</button>
                    {#if unsaved}
                        <button type="button" class={ICON} aria-label="Save current filters to {saved.name}" title="Save current filters to {saved.name}" onclick={() => ask({ what: 'replace', saved })}><Save class="size-3.5" /></button>
                    {/if}
                    <Menu.Root>
                        <Menu.Trigger>{#snippet child({ props })}<button {...props} type="button" class="{ICON} rounded-r-lg" aria-label="Actions for {saved.name}" title="Actions for {saved.name}"><More class="size-3.5" /></button>{/snippet}</Menu.Trigger>
                        <Menu.Content align="end" class="w-44" collisionPadding={8}>
                            <Menu.Item class="max-md:min-h-11" disabled={place === 0} onSelect={() => savedStub.move(list, saved.name, place - 1)}>Move left</Menu.Item>
                            <Menu.Item class="max-md:min-h-11" disabled={place === all.length - 1} onSelect={() => savedStub.move(list, saved.name, place + 1)}>Move right</Menu.Item>
                            <Menu.Separator />
                            <Menu.Item class="max-md:min-h-11" onSelect={() => ask({ what: 'rename', saved })}>Rename</Menu.Item>
                            <Menu.Item variant="destructive" class="max-md:min-h-11" onSelect={() => ask({ what: 'delete', saved })}>Delete</Menu.Item>
                        </Menu.Content>
                    </Menu.Root>
                </div>
            {/each}
            {#if unsaved}
                <Button variant="outline" class="border-dashed text-muted-foreground max-md:h-11" onclick={() => ask({ what: 'save' })}><Add />Save as new filter</Button>
            {/if}
        </div>
    {/if}
</div>

<Dialog.Root bind:open>
    <Dialog.Content onCloseAutoFocus={back}>
        {#if asked.what === 'save' || asked.what === 'rename'}
            {@const title = asked.what === 'save' ? 'Save filter' : 'Rename filter'}
            <form class="grid gap-4" novalidate onsubmit={named}>
                <Dialog.Header><Dialog.Title>{title}</Dialog.Title></Dialog.Header>
                <div>
                    <label class="mb-2 block text-sm font-medium" for="filter-name">Name</label>
                    <Input id="filter-name" class="max-md:h-11" bind:value={name} oninput={() => error = ''} autocomplete="off" aria-invalid={error !== ''} aria-describedby="filter-name-error" />
                    <p id="filter-name-error" role="alert" class="mt-2 text-sm text-destructive empty:hidden">{error}</p>
                </div>
                <Dialog.Footer>
                    <Button variant="outline" class="max-md:h-11" onclick={() => open = false}>Cancel</Button>
                    <Button type="submit" class="max-md:h-11" disabled={!name.trim()}>{asked.what === 'save' ? 'Save filter' : 'Rename'}</Button>
                </Dialog.Footer>
            </form>
        {:else}
            <Dialog.Header>
                <Dialog.Title>{asked.what === 'replace' ? 'Replace filter' : 'Delete filter'}</Dialog.Title>
                <Dialog.Description class="wrap-anywhere">
                    {asked.what === 'replace' ? `The conditions saved as "${asked.saved.name}" will be replaced by those of the list.` : `"${asked.saved.name}" will be deleted.`}
                </Dialog.Description>
            </Dialog.Header>
            <Dialog.Footer>
                <Button variant="outline" class="max-md:h-11" onclick={() => open = false}>Cancel</Button>
                {#if asked.what === 'replace'}
                    <Button class="max-md:h-11" onclick={replace}>Replace filter</Button>
                {:else}
                    <Button variant="destructive" class="max-md:h-11" onclick={remove}>Delete filter</Button>
                {/if}
            </Dialog.Footer>
        {/if}
    </Dialog.Content>
</Dialog.Root>
