<script lang="ts">
    // Adding a server, a bot or a relay by its address (US-B43…US-B47, US-C16…US-C21, US-D17…US-D21).
    import Loader from '@lucide/svelte/icons/loader-circle';
    import { toast } from 'svelte-sonner';
    import type { Result } from '@/ports';
    import { Button } from '@/components/ui/button';
    import * as Dialog from '@/components/ui/dialog';
    import { Input } from '@/components/ui/input';

    interface Props {
        open: boolean;
        kind: 'server' | 'bot' | 'relay';
        add: (address: string) => Promise<Result<void>>;
        onadded: () => void;
    }

    let { open = $bindable(), kind, add, onadded }: Props = $props();

    const texts = {
        server: {
            ask: 'Paste its SMP or XFTP address.',
            hint: 'smp://identity@smp.example.com',
            done: 'The server is added to the database. If the server is available, it will soon appear in the table for everyone.',
        },
        bot: {
            ask: 'Paste its invite link.',
            hint: 'https://smp.example.com/a#…',
            done: 'The bot was submitted and will appear after it has been moderated and approved.',
        },
        relay: {
            ask: 'Paste its address.',
            hint: 'https://smp.example.com/r#…',
            done: 'The relay is added to the database. If the relay is available, it will soon appear in the table for everyone.',
        },
    };

    let address = $state('');
    let error = $state('');
    let refused = $state(false);
    let sending = $state(false);

    $effect(() => {
        if (!open) {
            address = '';
            error = '';
        }
    });

    const send = async (event: SubmitEvent) => {
        event.preventDefault();
        if (sending || !address.trim()) return;
        sending = true;
        const added = await add(address.trim());
        sending = false;
        if (!added.ok) {
            // What the website says when the function gave no answer of its own: nothing is wrong with the address.
            refused = added.error !== `Failed to add ${kind}`;
            error = refused ? added.error : `The ${kind} could not be added. Check your connection and try again.`;
            return;
        }
        open = false;
        toast.success(texts[kind].done, { duration: 8000 });
        onadded();
    };
</script>

<Dialog.Root bind:open>
    <Dialog.Content>
        <form class="grid gap-4" novalidate onsubmit={send}>
            <Dialog.Header>
                <Dialog.Title>Add a {kind}</Dialog.Title>
                <Dialog.Description>{texts[kind].ask}</Dialog.Description>
            </Dialog.Header>
            <div>
                <Input id="address" bind:value={address} oninput={() => error = ''} aria-label="Address of the {kind}" placeholder={texts[kind].hint} autocomplete="off" spellcheck={false} aria-invalid={error !== '' && refused} aria-describedby="address-error" />
                <p id="address-error" role="alert" class="mt-2 text-sm wrap-anywhere text-destructive empty:hidden">{error}</p>
            </div>
            <Dialog.Footer>
                <Button variant="outline" onclick={() => open = false}>Cancel</Button>
                <Button type="submit" disabled={sending || !address.trim()}>{#if sending}<Loader class="animate-spin" />Adding…{:else}Add {kind}{/if}</Button>
            </Dialog.Footer>
        </form>
    </Dialog.Content>
</Dialog.Root>
