<script lang="ts">
    // The servers ticked, one after another (US-B35…US-B39).
    import Copy from '@lucide/svelte/icons/copy';
    import type { Server } from '@/ports';
    import { Button } from '@/components/ui/button';
    import * as Dialog from '@/components/ui/dialog';
    import { useWebsite } from '@/store/website';
    import { locationText } from '@/utils';
    import { copyAddress } from '../shared/copy';
    import Mark from '../shared/mark.svelte';
    import Qr from '../shared/qr.svelte';
    import Status from '../shared/status.svelte';
    import Uptimes from '../shared/uptimes.svelte';
    import { addressOf, hostOf, shortHost } from './address';

    let { open = $bindable(), servers }: { open: boolean; servers: Server[] } = $props();
    const { ports, labels } = useWebsite();

    let at = $state(0);
    let server: Server | undefined = $derived(servers[at]);
    let last = $derived(at >= servers.length - 1);

    $effect(() => {
        if (open) at = 0;
    });

    const next = () => {
        if (last) open = false;
        else at++;
    };
</script>

<Dialog.Root bind:open>
    <Dialog.Content class="max-h-[95dvh] overflow-y-auto">
        {#if server}
            <Dialog.Header>
                <Dialog.Title class="flex items-center gap-2"><Mark of={server.identity} /><span class="wrap-anywhere" title={hostOf(server)}>{shortHost(server)}</span></Dialog.Title>
                <Dialog.Description>{at + 1} of {servers.length}</Dialog.Description>
            </Dialog.Header>
            <div class="mx-auto w-56"><Qr address={addressOf(server)} /></div>
            <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
                <Status status={server.status} /><span>{server.protocol.toUpperCase()}</span>{#if server.country}<span>{locationText(server.country)}</span>{/if}
            </div>
            <div class="flex justify-center text-center"><Uptimes of={server} /></div>
            <Button variant="outline" class="max-md:h-11" onclick={() => server && copyAddress(ports.copying, addressOf(server))}><Copy />Copy address</Button>
            <Dialog.Footer>
                {#if at > 0}<Button variant="ghost" class="max-md:h-11 sm:mr-auto" onclick={() => at--}>Back</Button>{/if}
                <Button variant="outline" class="max-md:h-11" onclick={next}>{last ? 'Close' : 'Next'}</Button>
                <Button class="max-md:h-11" onclick={() => { if (server) labels.markAdded(server.uuid); next(); }}>Mark as added</Button>
            </Dialog.Footer>
        {/if}
    </Dialog.Content>
</Dialog.Root>
