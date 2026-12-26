import type { Filters, ListName, VisitorStorage, RememberedFilters as RememberedFiltersPort } from '../ports';

/** The filters a list was last left with, in this browser (US-B23, US-C10, US-D10b). */
export class RememberedFilters implements RememberedFiltersPort {
    constructor(private readonly storage: VisitorStorage) {}

    recall(_list: ListName): Filters | null {
        void this.storage;
        throw new Error('todo');
    }

    remember(_list: ListName, _filters: Filters): void {
        throw new Error('todo');
    }
}
