<script lang="ts">
    import { heading } from './shared/arriving';
    import Tile from './shared/tile.svelte';
</script>

{#snippet guide(href: string, text: string)}<a class="underline underline-offset-4" {href} target="_blank" rel="noopener noreferrer">{text}</a>{/snippet}

<svelte:head><title>FAQ · SimpleX Catalog</title></svelte:head>

<Tile class="sm:py-8!">
    <h1 use:heading class="text-3xl font-semibold tracking-tight sm:text-4xl">FAQ</h1>
    <div class="mt-8 max-w-prose [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:font-medium [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
        <h2>How to deploy your own server?</h2>
        <p>There are several guides to deploy your own SMP and XFTP server:</p>
        <ul>
            <li>{@render guide('https://simplex.chat/docs/server.html', 'Official guide: SMP')}</li>
            <li>{@render guide('https://simplex.chat/docs/xftp-server.html', 'Official guide: XFTP')}</li>
            <li>{@render guide('https://github.com/ed-asriyan/simplex-servers-docker', 'Unofficial guide: SMP & XFTP - one command with docker compose')}</li>
        </ul>
        <h2>How to deploy your own relay?</h2>
        <p>{@render guide('https://simplex.chat/docs/chat-relay.html', 'Official guide: Relay')}</p>
        <h2>How to create your own bot?</h2>
        <p>{@render guide('https://github.com/simplex-chat/simplex-chat/tree/stable/bots#readme', 'Official guide: Bot')}</p>
        <h2>I submitted a bot but it didn't appear</h2>
        <ol>
            <li>All bots go through manual moderation. Wait up to 3 days for the bot to appear in the catalog.</li>
            <li>If the bot hasn't appeared after 3 days, check that the bot is online, the submitted contact link is active, and it does not contain NSFW or other unacceptable content. If everything looks good, please submit {@render guide('https://github.com/ed-asriyan/simplex-catalog/issues/new', 'a bug report')}.</li>
        </ol>
    </div>
</Tile>
