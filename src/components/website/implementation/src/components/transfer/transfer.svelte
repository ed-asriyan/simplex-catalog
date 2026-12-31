<script lang="ts">
    // Taking everything this browser keeps for the visitor to another one, as a file (US-F1…US-F5).
    import Transfer from '@lucide/svelte/icons/arrow-down-up';
    import { toast } from 'svelte-sonner';
    import { Button } from '@/components/ui/button';
    import * as Dialog from '@/components/ui/dialog';
    import * as Menu from '@/components/ui/dropdown-menu';
    import type { Import } from '@/ports';
    import { useWebsite } from '@/store/website';
    import { count } from '@/utils';

    const { ports: { transfer }, labels, replaced } = useWebsite();

    let open = $state(false);
    /** What the dialog asks about; it stays while the dialog closes, so what it reads does not change. */
    let read = $state.raw<Import>({ everything: false, labels: {} });
    let shown = $derived(read.everything ? read.contents.labels : read.labels);
    let button = $state<HTMLElement | null>(null);

    const choose = async () => {
        const file = await transfer.read();
        if (!file.ok) {
            toast.error(file.error);
            return;
        }
        if (file.value === null) return;
        read = file.value;
        open = true;
    };
    const replace = () => {
        transfer.replace(read);
        labels.reload();
        replaced.update(times => times + 1);
        open = false;
        toast.success('Imported');
    };
    const back = (event: Event) => {
        event.preventDefault();
        button?.focus();
    };
    const savedOf = (given: Import) => given.everything ? Object.values(given.contents.savedFilters).reduce((total, list) => total + list.length, 0) : null;
</script>

<Menu.Root>
    <Menu.Trigger>{#snippet child({ props })}<Button {...props} bind:ref={button} variant="outline" class="max-md:h-11"><Transfer />Import and export</Button>{/snippet}</Menu.Trigger>
    <Menu.Content align="start" class="w-44">
        <Menu.Item class="max-md:min-h-11" onSelect={() => transfer.export()}>Export</Menu.Item>
        <Menu.Item class="max-md:min-h-11" onSelect={choose}>Import</Menu.Item>
    </Menu.Content>
</Menu.Root>

<Dialog.Root bind:open>
    <Dialog.Content onCloseAutoFocus={back}>
        <Dialog.Header>
            <Dialog.Title>Import</Dialog.Title>
            <Dialog.Description>{read.everything ? 'Everything saved in this browser will be replaced by the file\'s:' : 'The labels in this browser will be replaced by the file\'s:'}</Dialog.Description>
        </Dialog.Header>
        <ul class="text-sm">
            {#if read.everything}<li>Saved filters: {savedOf(read)}</li>{/if}
            <li>Label "added": {count(shown.added?.length ?? 0, 'server')}</li>
            <li>Label "ignored": {count(shown.ignored?.length ?? 0, 'server')}</li>
        </ul>
        <Dialog.Footer>
            <Button variant="outline" class="max-md:h-11" onclick={() => open = false}>Cancel</Button>
            <Button class="max-md:h-11" onclick={replace}>Replace</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
