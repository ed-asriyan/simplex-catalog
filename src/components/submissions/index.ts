// Reads what is added to the catalog, and stores what it accepts (US-B43…US-B47, US-B54, US-C16…US-C21,
// US-D17…US-D21).

import type { Inbound, Outbound } from '../../ports/submissions/ports.ts';
import { Submissions } from './src/submissions.ts';

/** The submissions, over the database. */
export const newSubmissions = (outbound: Outbound): Inbound => new Submissions(outbound);
