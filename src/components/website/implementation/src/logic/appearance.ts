import type { Appearance as AppearancePort, TableName, Theme, VisitorStorage } from '../ports';

/** How the visitor chose the website to look, in this browser (US-A17, US-B58, US-D26). */
export class Appearance implements AppearancePort {
    constructor(private readonly storage: VisitorStorage) {}

    theme(): Theme | null {
        void this.storage;
        throw new Error('todo');
    }

    chooseTheme(_theme: Theme): void {
        throw new Error('todo');
    }

    hiddenColumns(_table: TableName): string[] {
        throw new Error('todo');
    }

    hideColumns(_table: TableName, _columns: string[]): void {
        throw new Error('todo');
    }
}
