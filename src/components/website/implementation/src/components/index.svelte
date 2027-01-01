<script lang="ts">
    import { goto, Router, type RouteConfig } from '@mateothegreat/svelte5-router';
    import Bot from '@lucide/svelte/icons/bot';
    import Help from '@lucide/svelte/icons/circle-question-mark';
    import Channels from '@lucide/svelte/icons/megaphone';
    import Menu from '@lucide/svelte/icons/menu';
    import Moon from '@lucide/svelte/icons/moon';
    import Themes from '@lucide/svelte/icons/palette';
    import Relay from '@lucide/svelte/icons/radio-tower';
    import Server from '@lucide/svelte/icons/server';
    import Sun from '@lucide/svelte/icons/sun';
    import Groups from '@lucide/svelte/icons/users';
    import Close from '@lucide/svelte/icons/x';
    import { Button } from '@/components/ui/button';
    import * as Sheet from '@/components/ui/sheet';
    import { Toaster } from '@/components/ui/sonner';
    import { settings } from '@/settings';
    import { useWebsite } from '@/store/website';
    import Bots from './bots/index.svelte';
    import FAQ from './faq.svelte';
    import Relays from './relays/index.svelte';
    import Servers from './servers/index.svelte';
    import Sponsors from './sponsors.svelte';
    import Transfer from './transfer/transfer.svelte';

    const routes: RouteConfig[] = [
        { path: '', hooks: { pre: () => { goto('/#/servers'); } } },
        { path: 'bots', component: Bots },
        { path: 'relays', component: Relays },
        { path: 'servers', component: Servers },
        { path: 'faq', component: FAQ },
    ];

    const { ports, countries, replaced } = useWebsite();
    countries.load();

    const DIRECTORY = 'https://simplex.chat/directory/';
    const items = [
        { name: 'Servers', icon: Server, href: '/#/servers' },
        { name: 'Bots', icon: Bot, href: '/#/bots' },
        { name: 'Relays', icon: Relay, href: '/#/relays' },
        { name: 'Groups', icon: Groups, href: DIRECTORY },
        { name: 'Channels', icon: Channels, href: DIRECTORY },
        { name: 'Themes', icon: Themes, href: 'https://slcw.github.io/SimpleX-Themes/' },
        { name: 'FAQ', icon: Help, href: '/#/faq' },
    ];
    const credits = [['SimpleX', 'https://simplex.chat'], ['Svelte', 'https://svelte.dev'], ['Supabase', 'https://supabase.com'], ['shadcn-svelte', 'https://shadcn-svelte.com'], ['Lucide', 'https://lucide.dev']];

    let hash = $state(location.hash);
    const moved = () => {
        const was = hash;
        hash = location.hash;
        if (was.split('?')[0] !== hash.split('?')[0]) scrollTo(0, 0);
    };
    // The router says a move it makes by these events.
    $effect(() => {
        const events = ['hashchange', 'popstate', 'pushState', 'replaceState'];
        for (const name of events) addEventListener(name, moved);
        return () => { for (const name of events) removeEventListener(name, moved); };
    });
    const isHere = (href: string) => href.startsWith('/#') && new RegExp(`^${href.slice(1)}(?:[/?]|$)`).test(hash);
    const away = (href: string) => href.startsWith('/#') ? {} : { target: '_blank', rel: 'noopener noreferrer' };

    const system = matchMedia('(prefers-color-scheme: dark)');
    let systemDark = $state(system.matches);
    system.addEventListener('change', () => systemDark = system.matches);
    let theme = $state(ports.appearance.theme());
    $effect(() => {
        void $replaced;
        theme = ports.appearance.theme();
    });
    let dark = $derived(theme ? theme === 'dark' : systemDark);
    const switchTheme = () => {
        theme = dark ? 'light' : 'dark';
        ports.appearance.chooseTheme(theme);
    };
    $effect(() => {
        document.documentElement.classList.toggle('dark', dark);
    });

    let menu = $state(false);
</script>



<Toaster position="bottom-center" theme={dark ? 'dark' : 'light'} />

<header class="sticky top-0 z-20 border-b bg-card">
    <nav aria-label="Main" class="mx-auto flex h-14 max-w-[1280px] items-center gap-1 px-4 sm:px-6">
        <Sheet.Root bind:open={menu}>
            <Sheet.Trigger>{#snippet child({ props })}<Button {...props} variant="ghost" size="icon" class="-ml-2 max-md:size-11 lg:hidden" aria-label="Open menu" title="Open menu"><Menu /></Button>{/snippet}</Sheet.Trigger>
            <Sheet.Content side="left" class="w-72" showCloseButton={false}>
                <Sheet.Header class="flex-row items-center justify-between">
                    <Sheet.Title>SimpleX Catalog</Sheet.Title>
                    <Sheet.Close>{#snippet child({ props })}<Button {...props} variant="ghost" size="icon" class="size-11" aria-label="Close menu" title="Close menu"><Close /></Button>{/snippet}</Sheet.Close>
                </Sheet.Header>
                <nav aria-label="Menu" class="flex flex-col gap-1 px-3">
                    {#each items as { name, icon: Icon, href } (name)}
                        <Button variant={isHere(href) ? 'secondary' : 'ghost'} class="h-11 justify-start" {href} {...away(href)} aria-current={isHere(href) ? 'page' : undefined} onclick={() => menu = false}><Icon />{name}</Button>
                    {/each}
                    <Button variant="ghost" class="mt-3 h-11 justify-start" href={settings.simplexGroupLink} target="_blank" rel="noopener noreferrer" title="Join the group chat @ SimpleX!">Join the chat</Button>
                    <div class="mt-3 px-2.5"><Sponsors /></div>
                </nav>
            </Sheet.Content>
        </Sheet.Root>

        <a href="/#/" title="Back to Home" class="mr-4 rounded-sm font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50">SimpleX Catalog</a>

        <div class="flex gap-0.5 max-lg:hidden">
            {#each items as { name, icon: Icon, href } (name)}
                <Button variant={isHere(href) ? 'secondary' : 'ghost'} class={isHere(href) ? '' : 'text-muted-foreground'} {href} {...away(href)} aria-current={isHere(href) ? 'page' : undefined}><Icon />{name}</Button>
            {/each}
        </div>

        <div class="ml-auto flex items-center gap-1">
            <span class="mr-2 max-2xl:hidden"><Sponsors /></span>
            <Button variant="ghost" class="text-muted-foreground max-lg:hidden" href={settings.simplexGroupLink} target="_blank" rel="noopener noreferrer" title="Join the group chat @ SimpleX!">Join the chat</Button>
            <Button variant="ghost" size="icon" class="max-md:size-11" href="https://github.com/ed-asriyan/simplex-catalog-frontend" target="_blank" rel="noopener noreferrer" aria-label="View source on GitHub" title="View source on GitHub">
                <!-- GitHub's own mark: Lucide has no brands. -->
                <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8" /></svg>
            </Button>
            <Button variant="ghost" size="icon" class="max-md:size-11" aria-label="Switch theme" title="Switch theme" onclick={switchTheme}>{#if dark}<Sun />{:else}<Moon />{/if}</Button>
        </div>
    </nav>
</header>

<main class="mx-auto grid max-w-[1280px] gap-2 p-2 sm:gap-4 sm:px-6 sm:py-4 [&>*]:min-w-0">
    <Router {routes} />
</main>

<footer class="mx-auto max-w-[1280px] px-6 pt-4 pb-12 text-sm text-muted-foreground sm:px-12">
    <p>The website is not affiliated with the SimpleX team. Content is contributed by anonymous users.<br />Servers, bots and relays that have been inactive for 90 days or more may be removed from the directory.</p>
    <div class="mt-4"><Transfer /></div>
    <p class="mt-4 max-lg:hidden 2xl:hidden"><Sponsors /></p>
    <p class="mt-4">Powered by{#each credits as [name, href] (name)}{' · '}<a class="underline-offset-4 hover:underline" {href} target="_blank" rel="noopener noreferrer">{name}</a>{/each}</p>
    <p class="mt-4"><a class="underline-offset-4 hover:underline" href="https://asriyan.me" target="_blank" rel="noopener noreferrer">Ed Asriyan</a></p>
</footer>
