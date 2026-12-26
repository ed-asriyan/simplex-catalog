import type { Appearance as AppearancePort, TableName, Theme, VisitorStorage } from '../ports';

const isTheme = (value: unknown): value is Theme => value === 'light' || value === 'dark';

/** How the visitor chose the website to look, in this browser (US-A17, US-B58, US-D26); what the browser does not keep lasts as long as the page. */
export class Appearance implements AppearancePort {
    constructor(private readonly storage: VisitorStorage) {}

    theme(): Theme | null {
        const kept = this.storage.loadTheme();
        return kept.ok && isTheme(kept.value) ? kept.value : null;
    }

    chooseTheme(theme: Theme): void {
        this.storage.saveTheme(theme);
    }

    hiddenColumns(table: TableName): string[] {
        const kept = this.storage.loadHiddenColumns(table);
        if (!kept.ok || !Array.isArray(kept.value)) return [];
        return kept.value.filter(column => typeof column === 'string');
    }

    hideColumns(table: TableName, columns: string[]): void {
        this.storage.saveHiddenColumns(table, columns);
    }
}
