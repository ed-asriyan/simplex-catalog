<script lang="ts">
    // Taking everything this browser keeps for the visitor to another one, as a file (US-F1…US-F5).
    import Transfer from '@lucide/svelte/icons/arrow-down-up';
    import { toast } from 'svelte-sonner';
    import { Button } from '@/components/ui/button';
    import * as Dialog from '@/components/ui/dialog';
    import * as Menu from '@/components/ui/dropdown-menu';
    import { count } from '@/utils';
    import { transferStub, type Read } from './transfer-stub';

    let open = $state(false);
    let read = $state.raw<Read>({ filters: 0, added: 0, ignored: 0 });
    let file = $state<HTMLInputElement>();
    let button = $state<HTMLElement | null>(null);

    const chosen = async () => {
        const [picked] = file?.files ?? [];
        if (!picked) return;
        const given = await transferStub.read(picked);
        // The same file can be chosen again.
        if (file) file.value = '';
        if (!given) {
            toast.error('The file is not an export of SimpleX Catalog');
            return;
        }
        read = given;
        open = true;
    };
    const replace = () => {
        transferStub.replace(read);
        open = false;
        toast.success('Imported');
    };
    const back = (event: Event) => {
        event.preventDefault();
        button?.focus();
    };
</script>

<input bind:this={file} type="file" accept="application/json" class="hidden" aria-label="Import file" onchange={chosen} />

<Menu.Root>
    <Menu.Trigger>{#snippet child({ props })}<Button {...props} bind:ref={button} variant="outline" class="max-md:h-11"><Transfer />Import and export</Button>{/snippet}</Menu.Trigger>
    <Menu.Content align="start" class="w-44">
        <Menu.Item class="max-md:min-h-11" onSelect={() => transferStub.export()}>Export</Menu.Item>
        <Menu.Item class="max-md:min-h-11" onSelect={() => file?.click()}>Import</Menu.Item>
    </Menu.Content>
</Menu.Root>

<Dialog.Root bind:open>
    <Dialog.Content onCloseAutoFocus={back}>
        <Dialog.Header>
            <Dialog.Title>Import</Dialog.Title>
            <Dialog.Description>{read.filters === undefined ? 'The labels in this browser will be replaced by the file\'s:' : 'Everything saved in this browser will be replaced by the file\'s:'}</Dialog.Description>
        </Dialog.Header>
        <ul class="text-sm">
            {#if read.filters !== undefined}<li>Saved filters: {read.filters}</li>{/if}
            <li>Label "added": {count(read.added, 'server')}</li>
            <li>Label "ignored": {count(read.ignored, 'server')}</li>
        </ul>
        <Dialog.Footer>
            <Button variant="outline" class="max-md:h-11" onclick={() => open = false}>Cancel</Button>
            <Button class="max-md:h-11" onclick={replace}>Replace</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
