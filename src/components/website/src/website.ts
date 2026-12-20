// Makes the website: its settings set, its logic over its outbound ports, and, when it is mounted, error reports
// started, when the build gives them their key, and its pages put in the page.

import { mount } from 'svelte';
import * as Sentry from '@sentry/svelte';
import type { Inbound, Outbound, Settings } from '../../../ports/website/ports';
import Root from './App.svelte';
import { makeOutboundPorts } from './adapters';
import { makeInboundPorts } from './logic';
import { settings as current } from './settings';

/** The website, over the catalog and the functions `outbound` reaches, with what the build gives it. */
export function website(outbound: Outbound, settings: Settings): Inbound {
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
