<script lang="ts">
    import Analytics from './analytics.svelte';
    import Page from './components/index.svelte';
    import { settings } from './settings';
    import type { InboundPorts } from './ports';
    import { provideWebsite } from './store/website';
    import './app.css';

    interface Props {
        ports: InboundPorts;
    }

    let { ports }: Props = $props();

    // The ports are made once, before the website is mounted, and never change.
    // svelte-ignore state_referenced_locally
    provideWebsite(ports);

</script>

<Analytics/>

{#if !settings.isProduction}
    <span class="pointer-events-none fixed bottom-0 left-0 z-50 bg-card px-2 text-xs text-muted-foreground">
        Running in non-production environment: environment="{ settings.environment }", isProd={ settings.isProduction }
    </span>
{/if}

<Page />
