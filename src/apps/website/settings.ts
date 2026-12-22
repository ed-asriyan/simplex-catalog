// What the build gives the website, from the `VITE_*` variables of `.env` (or the build's arguments).

import type { Settings } from '../../components/website/ports/ports';

export const supabaseUrl = import.meta.env['VITE_SUPABASE_URL'] as string;
export const supabaseKey = import.meta.env['VITE_SUPABASE_KEY'] as string;

export const settings: Settings = {
    url: import.meta.env['VITE_URL']?.trim(),
    environment: import.meta.env['MODE'],
    isProduction: import.meta.env['PROD'] && import.meta.env['MODE'] === 'production',
    sentryDsn: import.meta.env['VITE_SENTRY_DSN']?.trim(),
    analyticsMeasurementId: import.meta.env['VITE_ANALYTICS_MEASHUREMENT_ID']?.trim(),
    simplexGroupLink: import.meta.env['VITE_SIMPLEX_GROUP_LINK']?.trim(),
};
