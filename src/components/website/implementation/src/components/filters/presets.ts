// The quick filters the website has of its own, before those a visitor saved: they are only to take, and are neither
// changed nor moved nor deleted. Only the servers' list has them.

import type { ListName } from '@/ports';
import { condition, type Groups } from './conditions';

export interface Preset {
    name: string;
    groups: Groups;
}

const online = condition('status', 'is', 'online');
const reliable = condition('uptime90', 'min', '90');
// An uptime counts from the first check, so a server just added would have 100% without having shown anything.
const known = condition('added', 'older', '30');

const PRESETS: Record<ListName, Preset[]> = {
    servers: [
        { name: 'Reliable clearnet', groups: [[online, reliable, known, condition('location', 'not', 'tor', 'yggdrasil', 'i2p')]] },
        { name: 'Reliable Tor', groups: [[online, reliable, known, condition('location', 'is', 'tor')]] },
    ],
    bots: [],
    relays: [],
};

export const presetsOf = (list: ListName): Preset[] => PRESETS[list];
