<script lang="ts">
    // A list's saved filters: saving its conditions under a name, and taking, renaming, replacing and deleting what
    // was saved (US-E12…US-E22).
    import Bookmark from '@lucide/svelte/icons/bookmark';
    import Save from '@lucide/svelte/icons/bookmark-plus';
    import More from '@lucide/svelte/icons/ellipsis';
    import { tick } from 'svelte';
    import { toast } from 'svelte-sonner';
    import type { ListName } from '@/ports';
    import { Button } from '@/components/ui/button';
    import * as Dialog from '@/components/ui/dialog';
    import * as Menu from '@/components/ui/dropdown-menu';
    import { Input } from '@/components/ui/input';
    import * as Popover from '@/components/ui/popover';
    import type { Groups } from './conditions';
    import { savedStub, type Saved } from './saved-stub.svelte';

    let { list, groups, change }: { list: ListName; groups: Groups; change: (groups: Groups) => void } = $props();

    type Asked = { what: 'save' } | { what: 'rename' | 'replace' | 'delete'; saved: Saved };

    let all = $derived(savedStub.list(list));
    let listOpen = $state(false);
    let open = $state(false);
    /** What the dialog asks; it stays while the dialog closes, so what it reads does not change. */
    let asked = $state.raw<Asked>({ what: 'save' });
    let name = $state('');
    let error = $state('');

    let box = $state<HTMLElement>();
    const ask = (next: Asked) => {
        asked = next;
        name = next.what === 'rename' ? next.saved.name : '';
        error = '';
        listOpen = false;
        open = true;
    };
    // What opened the dialog is gone with the list it was in, or with the last filter saved.
    const back = async (event: Event) => {
        event.preventDefault();
        await tick();
        (box?.querySelector<HTMLElement>('[data-back]') ?? box?.closest('[aria-label="Filters"]')?.querySelector<HTMLElement>('button'))?.focus();
    };
    const take = (saved: Saved) => {
        listOpen = false;
        change(saved.groups.map(group => group.map(({ field, asked, values }) => ({ field, asked, values: [...values] }))));
    };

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
</script>

<div class="contents" bind:this={box}>
    {#if groups.length > 0}
        <Button data-back={all.length === 0 ? '' : undefined} variant="ghost" class="text-muted-foreground max-md:h-11" onclick={() => ask({ what: 'save' })}><Save />Save filter</Button>
    {/if}
    {#if all.length > 0}
        <Popover.Root bind:open={listOpen}>
            <Popover.Trigger>{#snippet child({ props })}<Button {...props} data-back variant="ghost" class="text-muted-foreground max-md:h-11"><Bookmark />Saved filters</Button>{/snippet}</Popover.Trigger>
            <!-- With conditions its button is at the right of its row, without them at the left. -->
            <Popover.Content align={groups.length > 0 ? 'end' : 'start'} collisionPadding={8} class="w-72 gap-0 p-1" aria-label="Saved filters">
                <ul class="max-h-80 overflow-y-auto">
                    {#each all as saved (saved.name)}
                        <li class="flex items-center gap-1">
                            <button type="button" class="min-w-0 flex-1 truncate rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset max-md:min-h-11"
                                title={saved.name} onclick={() => take(saved)}>{saved.name}</button>
                            <Menu.Root>
                                <Menu.Trigger>{#snippet child({ props })}<Button {...props} variant="ghost" size="icon-sm" class="text-muted-foreground max-md:size-11" aria-label="Actions for {saved.name}" title="Actions for {saved.name}"><More /></Button>{/snippet}</Menu.Trigger>
                                <Menu.Content align="end" class="w-60">
                                    <Menu.Item class="max-md:min-h-11" onSelect={() => ask({ what: 'rename', saved })}>Rename</Menu.Item>
                                    <Menu.Item class="max-md:min-h-11" disabled={groups.length === 0} onSelect={() => ask({ what: 'replace', saved })}>Replace with current filters</Menu.Item>
                                    <Menu.Item variant="destructive" class="max-md:min-h-11" onSelect={() => ask({ what: 'delete', saved })}>Delete</Menu.Item>
                                </Menu.Content>
                            </Menu.Root>
                        </li>
                    {/each}
                </ul>
            </Popover.Content>
        </Popover.Root>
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
