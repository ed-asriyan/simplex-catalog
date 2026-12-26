import type { Server } from '@/ports';

/** The server's whole address, which is copied and which its QR code holds. */
export const addressOf = ({ protocol, identity, host }: Server): string => `${protocol}://${identity}@${host}`;

/** Its info page: over HTTP for a server on a network that is not the internet (US-B7). */
export const infoPageOf = ({ country, host }: Server): string => `${['TOR', 'YGGDRASIL', 'I2P'].includes(country) ? 'http' : 'https'}://${host}`;

const LONG = 30;

/** Its host, the last 30 characters of a longer one (US-B5). */
export const shortHost = ({ host }: Server): string => host.length > LONG ? `…${host.slice(-LONG)}` : host;
