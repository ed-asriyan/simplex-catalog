<script lang="ts">
    import Copy from '@lucide/svelte/icons/copy';
    import Open from '@lucide/svelte/icons/external-link';
    import type { Bot, BotCheck, BotDetails } from '@/ports';
    import { Button } from '@/components/ui/button';
    import { readAll, valueOf } from '@/store/result';
    import { useWebsite } from '@/store/website';
    import { idInAddress } from '@/utils';
    import Ago from '../shared/ago.svelte';
    import Message from './message.svelte';
    import { copyAddress } from '../shared/copy';
    import Detail, { FACT } from '../shared/detail.svelte';
    import Face from '../shared/face.svelte';
    import Failed from '../shared/failed.svelte';
    import History from '../shared/history.svelte';
    import Loading from '../shared/loading.svelte';
    import Missing from '../shared/missing.svelte';
    import Status from '../shared/status.svelte';
    import Tile from '../shared/tile.svelte';

    let { route } = $props();
    const { ports } = useWebsite();
    let uuid = $derived.by(() => {
        void route;
        return idInAddress();
    });

    let times = $state(0);
    const read = async (uuid: string): Promise<{ bot: Bot; details: BotDetails; checks: BotCheck[] } | null> => {
        const [bot, details, checks] = await Promise.all([
            ports.bots.bot(uuid).then(valueOf),
            ports.bots.details(uuid).then(valueOf),
            readAll(page => ports.bots.checks([uuid], page)).then(valueOf),
        ]);
        return bot && details && { bot, details, checks };
    };
    let reading = $derived.by(() => {
        void times;
        return uuid === null ? Promise.resolve(null) : read(uuid);
    });
</script>

{#await reading}
    <Loading />
{:then found}
    {#if !found}
        <Missing kind="bot" />
    {:else}
        {@const { bot, details, checks } = found}
        <Detail list="Bots" of={bot} title={bot.name} address={bot.address}>
            {#snippet face()}<Face kind="bot" photo={bot.photo} size={56} />{/snippet}
            {#snippet line()}<Status status={bot.status} />{#if bot.lastCheck}<span class="text-muted-foreground">Checked <Ago date={bot.lastCheck} /></span>{/if}{/snippet}
            {#snippet actions()}
                <Button size="lg" class="max-md:h-11" href={bot.address} target="_blank" rel="noopener noreferrer"><Open />Open the bot</Button>
                <Button size="lg" class="max-md:h-11" variant="outline" onclick={() => copyAddress(ports.copying, bot.address)}><Copy />Copy address</Button>
            {/snippet}
            {#snippet facts()}
                <div class={FACT}><dt>Description</dt><dd class="max-w-prose">{#if bot.description}{bot.description}{:else}<span class="text-muted-foreground">Empty. Read the first message to understand how the bot works.</span>{/if}</dd></div>
                <div class={FACT}><dt>Added</dt><dd><Ago date={bot.createdAt} /></dd></div>
            {/snippet}
        </Detail>
        {#if details.greetingMessage || details.commands.length > 0}
            <Tile>
                <div class="grid gap-x-12 gap-y-8 {details.greetingMessage && details.commands.length > 0 ? 'md:grid-cols-2' : ''}">
                    {#if details.greetingMessage}
                        <div><h2 class="font-medium">First message</h2><div class="mt-4 w-fit max-w-prose rounded-xl rounded-tl-sm bg-muted px-4 py-3"><Message text={details.greetingMessage} /></div></div>
                    {/if}
                    {#if details.commands.length > 0}
                        <div>
                            <h2 id="commands" class="font-medium">Commands</h2>
                            <table class="mt-2 w-full text-sm" aria-labelledby="commands"><tbody>
                                {#each details.commands as { keyword, label } (keyword)}<tr class="h-11 border-b border-row-line"><td class="w-32 pr-4 font-medium">/{keyword.replace(/^\//, '')}</td><td>{label}</td></tr>{/each}
                            </tbody></table>
                        </div>
                    {/if}
                </div>
            </Tile>
        {/if}
        <History {checks} />
    {/if}
{:catch error}
    <Tile><Failed what="The bot" error={error.message} again={() => times++} /></Tile>
{/await}
