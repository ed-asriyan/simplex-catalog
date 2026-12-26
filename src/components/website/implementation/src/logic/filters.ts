// A list's conditions as its page's address says them (epic E), and what the counts put in them.

import type { ListName, VisitorCondition, VisitorGroups } from '../ports';

/** The conditions of a first visit (US-B23, US-C10, US-D10b). */
export function firstVisit(): VisitorGroups {
    throw new Error('todo');
}

/** The conditions as `filter` holds them in the address; `none` for no condition. */
export function toAddress(_groups: VisitorGroups): string {
    throw new Error('todo');
}

/**
 * The conditions of the address, by its query's parameters: `null` when it says nothing of them, `old` when it says
 * them in the form of before the conditions (US-B22c, US-C9, US-D10). What it says that is no condition of this
 * list is left out, and when nothing is left of it, it says nothing.
 */
export function fromAddress(_list: ListName, _params: Record<string, string>): { groups: VisitorGroups; old: boolean } | null {
    throw new Error('todo');
}

/** The groups, each with these conditions in place of those it had on their fields, its others kept; one group of them when there was none (US-B4, US-B24, US-B25, US-B26). */
export function withConditions(_groups: VisitorGroups, ..._conditions: VisitorCondition[]): VisitorGroups {
    throw new Error('todo');
}
