<script lang="ts">
    // Taking the visitor's labels to a file and back (US-B31…US-B33, US-B60).
    import More from '@lucide/svelte/icons/ellipsis';
    import { toast } from 'svelte-sonner';
    import type { Labels } from '@/ports';
    import { Button } from '@/components/ui/button';
    import * as Dialog from '@/components/ui/dialog';
    import * as Menu from '@/components/ui/dropdown-menu';
    import { labels as KNOWN } from '@/store/servers/labels-store';
    import { useWebsite } from '@/store/website';
    import { count } from '@/utils';

    const { ports, labels } = useWebsite();
    let read = $state<Labels | null>(null);
    let asking = $state(false);

    const choose = async () => {
        const file = await ports.labels.read();
        if (!file.ok) {
            toast.error(file.error);
            return;
        }
        if (file.value === null) return;
        if (!KNOWN.some(label => file.value?.[label])) {
            toast.error('The file is not a labels file');
            return;
        }
        read = file.value;
        asking = true;
    };
    const replace = () => {
        if (read) labels.replace(read);
        asking = false;
        toast.success('Labels replaced');
    };
</script>

<Menu.Root>
    <Menu.Trigger>{#snippet child({ props })}<Button {...props} variant="ghost" size="icon" class="max-md:size-11" aria-label="More actions" title="More actions"><More /></Button>{/snippet}</Menu.Trigger>
    <Menu.Content align="end" class="w-44">
        <Menu.Item class="max-md:min-h-11" onSelect={choose}>Import labels</Menu.Item>
        <Menu.Item class="max-md:min-h-11" onSelect={() => ports.labels.export()}>Export labels</Menu.Item>
    </Menu.Content>
</Menu.Root>

<Dialog.Root bind:open={asking}>
    <Dialog.Content>
        <Dialog.Header>
            <Dialog.Title>Import labels</Dialog.Title>
            <Dialog.Description>The current labels in this browser will be replaced by the import:</Dialog.Description>
        </Dialog.Header>
        <ul class="text-sm">{#each KNOWN as label (label)}<li>Label "{label}": {count(read?.[label]?.length ?? 0, 'server')}</li>{/each}</ul>
        <Dialog.Footer>
            <Button variant="outline" class="max-md:h-11" onclick={() => asking = false}>Cancel</Button>
            <Button class="max-md:h-11" onclick={replace}>Replace labels</Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
