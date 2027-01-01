import { beforeEach, describe, expect, it } from 'vitest';
import type { Environment, Export, Import } from '../ports';
import { FakeFiles, FakeStorage, err, ok, unwrap } from './fakes';
import { ServerLabels } from './server-labels';
import { Transfer } from './transfer';

const environment: Environment = { host: 'simplex-catalog.asriyan.me', now: () => new Date('2026-11-25T10:00:00.000Z') };
const NOT_EXPORT = { ok: false, error: 'The file is not an export of SimpleX Catalog' };

const filtersLeft = { groups: [[{ field: 'status', asked: 'is', values: ['offline'] }]], text: 'echo' };
const saved = [{ name: 'Gone', groups: [[{ field: 'status', asked: 'is', values: ['offline'] }]] }];
const nothing: Export = {
    version: 1, filters: {}, savedFilters: { servers: [], bots: [], relays: [] }, labels: { added: [], ignored: [] }, hiddenColumns: { servers: [], relays: [] },
};
const everything: Export = {
    version: 1,
    filters: { bots: filtersLeft },
    savedFilters: { servers: [], bots: saved, relays: [] },
    labels: { added: ['a'], ignored: ['b'] },
    hiddenColumns: { servers: ['protocol'], relays: ['created_at'] },
    theme: 'dark',
};

/** A browser: what it keeps, the files the visitor saves and chooses, and the website's logic over them. */
function browser() {
    const storage = new FakeStorage();
    const files = new FakeFiles();
    const labels = new ServerLabels(storage, files, environment);
    return { storage, files, labels, transfer: new Transfer(storage, files, environment, labels) };
}
type Browser = ReturnType<typeof browser>;

let here: Browser;
beforeEach(() => {
    here = browser();
});

/** A browser that keeps everything. */
function full(): Browser {
    const it = browser();
    it.storage.filters.set('bots', filtersLeft);
    it.storage.savedFilters.set('bots', saved);
    it.labels.replace(everything.labels);
    it.storage.hidden.set('servers', ['protocol']);
    it.storage.hidden.set('relays', ['created_at']);
    it.storage.theme = 'dark';
    return it;
}
const exported = (from: Browser): Export => {
    from.transfer.export();
    return JSON.parse(from.files.saved.at(-1)!.contents);
};
const chosen = async (by: Browser, contents: string): Promise<Import> => {
    by.files.chosen = ok(contents);
    return unwrap(await by.transfer.read())!;
};

describe('export', () => {
    // US-F2
    it('saves a file <host>_<time>.json', () => {
        here.transfer.export();
        expect(here.files.saved.map(file => [file.name, file.type])).toEqual([['simplex-catalog.asriyan.me_2026-11-25T10:00:00.000Z.json', 'application/json']]);
    });

    // US-F2
    it('holds everything the browser keeps', () => {
        expect(exported(full())).toEqual(everything);
    });

    // US-F2
    it('of a first visit holds nothing, and no theme', () => {
        expect(exported(here)).toEqual(nothing);
    });
});

describe('reading a file', () => {
    // US-F3
    it('gives what an export holds, and changes nothing', async () => {
        here.labels.toggle('x', 'added');
        expect(await chosen(here, JSON.stringify(everything))).toEqual({ everything: true, contents: everything });
        expect(here.files.opened).toEqual(['application/json']);
        expect(here.labels.current()).toEqual({ added: ['x'], ignored: [] });
        expect(here.storage.theme).toBeNull();
    });

    // US-F3c
    it('gives a file of labels alone as such, a label it has not being empty', async () => {
        expect(await chosen(here, '{"added": ["a", "b"]}')).toEqual({ everything: false, labels: { added: ['a', 'b'], ignored: [] } });
        expect(await chosen(here, '{"ignored": ["c"]}')).toEqual({ everything: false, labels: { added: [], ignored: ['c'] } });
    });

    // US-F3b
    it('says so of a file that is no export', async () => {
        for (const contents of ['not JSON', '{}', '[]', 'null', '"added"', '{"other": ["a"]}', '{"added": "a"}', '{"added": [1]}', '{"version": 2}',
            JSON.stringify({ ...everything, labels: { added: 'a' } }), JSON.stringify({ ...everything, savedFilters: 'none' })]) {
            here.files.chosen = ok(contents);
            expect(await here.transfer.read(), contents).toEqual(NOT_EXPORT);
        }
    });

    // US-F3
    it('gives null when no file is chosen, and the error of one that cannot be read', async () => {
        expect(await here.transfer.read()).toEqual(ok(null));
        here.files.chosen = err('Error reading file');
        expect(await here.transfer.read()).toEqual(err('Error reading file'));
    });
});

describe('putting a file in place of what is kept', () => {
    // US-F2, US-F4
    it('gives another browser everything the first one keeps', async () => {
        const file = exported(full());
        here.transfer.replace(await chosen(here, JSON.stringify(file)));
        expect(exported(here)).toEqual(everything);
        expect(here.labels.current()).toEqual(everything.labels);
    });

    // US-F4
    it('removes what the file has none of', async () => {
        const full_ = full();
        full_.transfer.replace(await chosen(full_, JSON.stringify(nothing)));
        expect(full_.storage.filters.size).toBe(0);
        expect(full_.labels.current()).toEqual({ added: [], ignored: [] });
        // A theme the file has none of stays.
        expect(exported(full_)).toEqual({ ...nothing, theme: 'dark' });
    });

    // US-F3c, US-F4
    it('of labels alone replaces the labels only', async () => {
        const full_ = full();
        full_.transfer.replace(await chosen(full_, '{"ignored": ["z"]}'));
        expect(exported(full_)).toEqual({ ...everything, labels: { added: [], ignored: ['z'] } });
    });

    // US-F4
    it('does not throw when the browser does not keep it, and has the labels on the page', async () => {
        const file = await chosen(here, JSON.stringify(everything));
        here.storage.saveFailure = 'quota';
        expect(() => here.transfer.replace(file)).not.toThrow();
        expect(here.labels.current()).toEqual(everything.labels);
    });
});
