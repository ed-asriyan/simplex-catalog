// STUB (US-E12…US-E22): the saved filters are kept in memory, so they are gone when the page is reloaded, until the
// website's logic keeps them in the browser.

import type { ListName } from '@/ports';
import type { Groups } from './conditions';

export interface Saved {
    name: string;
    groups: Groups;
}

const kept = $state<Record<ListName, Saved[]>>({ servers: [], bots: [], relays: [] });
const copy = (groups: Groups): Groups => groups.map(group => group.map(({ field, asked, values }) => ({ field, asked, values: [...values] })));

/** The conditions whatever their order, their groups' order and their values'. */
const canonical = (groups: Groups) => groups
    .map(group => group.map(({ field, asked, values }) => JSON.stringify([field, asked, [...values].sort()])).sort().join()).sort().join('|');
export const same = (a: Groups, b: Groups) => canonical(a) === canonical(b);

export const savedStub = {
    list: (list: ListName): Saved[] => [...kept[list]].sort((a, b) => a.name.localeCompare(b.name)),
    /** Whether a filter of the list, other than `except`, has the name, in any case. */
    taken: (list: ListName, name: string, except?: Saved) =>
        kept[list].some(saved => saved.name !== except?.name && saved.name.toLowerCase() === name.toLowerCase()),
    save: (list: ListName, name: string, groups: Groups) => { kept[list] = [...kept[list], { name, groups: copy(groups) }]; },
    rename: (list: ListName, old: Saved, name: string) => { kept[list] = kept[list].map(saved => saved.name === old.name ? { ...saved, name } : saved); },
    replace: (list: ListName, old: Saved, groups: Groups) => { kept[list] = kept[list].map(saved => saved.name === old.name ? { ...saved, groups: copy(groups) } : saved); },
    remove: (list: ListName, old: Saved) => { kept[list] = kept[list].filter(saved => saved.name !== old.name); },
};
