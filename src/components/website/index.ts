// The catalog's website (US-A…US-D): its pages over the catalog the component's `Outbound` reads, and the
// visitor's browser. Error reports and analytics are started here, each when the build gives it its key.

import { mount } from 'svelte';
import * as Sentry from '@sentry/svelte';
import type { Inbound, Outbound, Settings } from './ports';
import Root from './src/App.svelte';
import { makeOutboundPorts } from './src/adapters';
import { makeInboundPorts } from './src/logic';
import { settings as current } from './src/settings';

/** The website, over the catalog and the functions `outbound` reaches, with what the build gives it. */
export function newWebsite(outbound: Outbound, settings: Settings): Inbound {
    Object.assign(current, settings);
    const ports = makeInboundPorts(makeOutboundPorts(outbound));
    return {
        mount(target) {
            if (settings.sentryDsn) {
                Sentry.init({
                    dsn: settings.sentryDsn,
                    integrations: [
                        Sentry.browserTracingIntegration(),
                        Sentry.replayIntegration({ maskAllText: false, blockAllMedia: false }),
                    ],
                    environment: settings.environment,
                    tracesSampleRate: 1.0,
                    tracePropagationTargets: ['localhost', ...(settings.url ? [settings.url] : [])],
                    replaysSessionSampleRate: 0.1,
                    replaysOnErrorSampleRate: 1.0,
                });
            }
            mount(Root, { target, props: { ports } });
        },
    };
}
