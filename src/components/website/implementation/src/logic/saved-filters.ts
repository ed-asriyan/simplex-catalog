import type { ListName, QuickFilter, Result, VisitorGroups, VisitorStorage, SavedFilters as SavedFiltersPort } from '../ports';

/** The quick filters of the lists (US-E12…US-E27). */
export class SavedFilters implements SavedFiltersPort {
    constructor(private readonly storage: VisitorStorage) {}

    presets(_list: ListName): QuickFilter[] {
        throw new Error('todo');
    }

    saved(_list: ListName): QuickFilter[] {
        throw new Error('todo');
    }

    matches(_one: VisitorGroups, _other: VisitorGroups): boolean {
        throw new Error('todo');
    }

    save(_list: ListName, _name: string, _groups: VisitorGroups): Result<void> {
        throw new Error('todo');
    }

    rename(_list: ListName, _name: string, _to: string): Result<void> {
        throw new Error('todo');
    }

    replace(_list: ListName, _name: string, _groups: VisitorGroups): void {
        throw new Error('todo');
    }

    move(_list: ListName, _name: string, _by: -1 | 1): void {
        throw new Error('todo');
    }

    remove(_list: ListName, _name: string): void {
        throw new Error('todo');
    }
}
