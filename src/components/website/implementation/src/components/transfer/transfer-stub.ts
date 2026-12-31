// STUB (US-F2…US-F5): nothing of the browser is put in the file or taken from it. Any JSON file is read as an
// export with fixed counts, one with `_labels_` in its name as a file of labels alone, and any other file as no export.

export interface Read {
    /** Absent for a file of labels alone. */
    filters?: number;
    added: number;
    ignored: number;
}

export const transferStub = {
    export(): void {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob(['{}'], { type: 'application/json' }));
        link.download = `${location.hostname}_${new Date().toISOString()}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
    },
    async read(file: File): Promise<Read | null> {
        try {
            JSON.parse(await file.text());
        } catch {
            return null;
        }
        return { ...(file.name.includes('_labels_') ? {} : { filters: 3 }), added: 3, ignored: 1 };
    },
    replace(_read: Read): void {},
};
