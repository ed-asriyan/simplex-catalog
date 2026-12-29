import type { Server } from '@/ports';

// Stub: the port is read off `host`, for as long as `Server` does not give it on its own.
const DEFAULT_PORT = { smp: /:5223$/, xftp: /:443$/ } satisfies Record<Server['protocol'], RegExp>;

/** The server as the website writes it: its host, and its port only when not the default of its type. */
export const hostOf = ({ protocol, host }: Server): string => host.replace(DEFAULT_PORT[protocol], '');

/** The server's whole address, which is copied and which its QR code holds. */
export const addressOf = (server: Server): string => `${server.protocol}://${server.identity}@${hostOf(server)}`;

/** Its info page: over HTTP for a server on a network that is not the internet (US-B7). */
export const infoPageOf = (server: Server): string => `${['TOR', 'YGGDRASIL', 'I2P'].includes(server.country) ? 'http' : 'https'}://${hostOf(server)}`;

const LONG = 30;

/** Its host, the last 30 characters of a longer one (US-B5). */
export const shortHost = (server: Server): string => {
    const host = hostOf(server);
    return host.length > LONG ? `…${host.slice(-LONG)}` : host;
};
