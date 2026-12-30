import type { Server } from '@/ports';

const portOf = ({ port }: Server): string => port === null ? '' : `:${port}`;

/** The server as the website writes it: its host, and its port only when not the default of its type. */
export const hostOf = (server: Server): string => `${server.host}${portOf(server)}`;

/** The server's whole address, which is copied and which its QR code holds. */
export const addressOf = (server: Server): string => `${server.protocol}://${server.identity}@${hostOf(server)}`;

/** Its info page: over HTTP for a server on a network that is not the internet (US-B7). */
export const infoPageOf = (server: Server): string => `${['TOR', 'YGGDRASIL', 'I2P'].includes(server.country) ? 'http' : 'https'}://${hostOf(server)}`;

const LONG = 30;

/** Its host, the last 30 characters of a longer one, with its port after it, not counted among them (US-B5). */
export const shortHost = (server: Server): string =>
    `${server.host.length > LONG ? `…${server.host.slice(-LONG)}` : server.host}${portOf(server)}`;
