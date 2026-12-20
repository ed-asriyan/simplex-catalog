// The catalog's website (US-A…US-D): its pages over the catalog the component's `Outbound` reads, and the
// visitor's browser. Error reports and analytics are started inside it, each when the build gives it its key.

import type { Inbound, Outbound, Settings } from '../../ports/website/ports';
import { website } from './src/website';

/** The website, over the catalog and the functions `outbound` reaches, with what the build gives it. */
export function newWebsite(outbound: Outbound, settings: Settings): Inbound {
    return website(outbound, settings);
}
