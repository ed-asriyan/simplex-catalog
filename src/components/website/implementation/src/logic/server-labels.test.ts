import { beforeEach, describe, expect, it } from 'vitest';
import { FakeFiles, FakeStorage } from './fakes';
import type { Environment } from '../ports';
import { ServerLabels } from './server-labels';

const environment: Environment = { host: 'simplex-catalog.asriyan.me', now: () => new Date('2026-11-25T10:00:00.000Z') };

let storage: FakeStorage;
let files: FakeFiles;
let labels: ServerLabels;

beforeEach(() => {
    storage = new FakeStorage();
    files = new FakeFiles();
    labels = new ServerLabels(storage, files, environment);
});

describe('toggle', () => {
    // US-B30
    it('has no server labelled on a first visit', () => {
        expect(labels.current()).toEqual({ added: [], ignored: [] });
    });

    // US-B30
    it('sets a label, and clears it when the server has it', () => {
        labels.toggle('a', 'added');
        expect(labels.current().added).toEqual(['a']);
        labels.toggle('a', 'added');
        expect(labels.current().added).toEqual([]);
    });

    // US-B30
    it('keeps the two labels of a server apart', () => {
        labels.toggle('a', 'added');
        labels.toggle('a', 'ignored');
        labels.toggle('a', 'added');
        expect(labels.current()).toEqual({ added: [], ignored: ['a'] });
    });

    // US-B30
    it('saves all the labels in the browser with every toggle', () => {
        labels.toggle('a', 'added');
        labels.toggle('b', 'ignored');
        expect(storage.labels).toEqual({ added: ['a'], ignored: ['b'] });
        labels.toggle('a', 'added');
        expect(storage.labels).toEqual({ added: [], ignored: ['b'] });
    });

    // US-B30
    it('has the labels saved earlier when the visitor comes back', () => {
        storage.labels = { added: ['a', 'b'], ignored: ['c'] };
        const back = new ServerLabels(storage, files, environment);
        expect(back.current()).toEqual({ added: ['a', 'b'], ignored: ['c'] });
    });

    // US-B30
    it('has both labels, empty, when what the browser kept holds only one', () => {
        storage.labels = { added: ['a'] };
        expect(new ServerLabels(storage, files, environment).current()).toEqual({ added: ['a'], ignored: [] });
    });

    // US-B30
    it('starts with none, and does not throw, when the browser does not let the labels be read', () => {
        storage.loadFailure = 'blocked';
        expect(new ServerLabels(storage, files, environment).current()).toEqual({ added: [], ignored: [] });
    });

    // US-B30
    it('still sets the label on the page, and does not throw, when the browser does not keep it', () => {
        storage.saveFailure = 'quota';
        expect(() => labels.toggle('a', 'added')).not.toThrow();
        expect(labels.current().added).toEqual(['a']);
    });

    // US-B30
    it('does not give out what it holds to be changed from outside', () => {
        labels.toggle('a', 'added');
        labels.current().added.push('hacked');
        expect(labels.current().added).toEqual(['a']);
    });
});

describe('the added label', () => {
    // US-B38
    it('sets the label on the page and saves it in the browser immediately', () => {
        labels.markAdded('a');
        expect(labels.current().added).toEqual(['a']);
        expect(storage.labels).toEqual({ added: ['a'], ignored: [] });
    });

    // US-B38
    it('has the label saved earlier when the visitor comes back', () => {
        labels.markAdded('a');
        const back = new ServerLabels(storage, files, environment);
        expect(back.current().added).toEqual(['a']);
    });

    // US-B38
    it('does not duplicate the label if already added', () => {
        labels.markAdded('a');
        labels.markAdded('a');
        expect(labels.current().added).toEqual(['a']);
    });

    // US-B38
    it('does not clear the label of a server that has it', () => {
        labels.toggle('a', 'added');
        labels.markAdded('a');
        expect(labels.current().added).toEqual(['a']);
    });

    // US-B38
    it('still sets the label on the page, and does not throw, when the browser does not keep it', () => {
        storage.saveFailure = 'quota';
        expect(() => labels.markAdded('a')).not.toThrow();
        expect(labels.current().added).toEqual(['a']);
    });
});

describe('labels put in place of the visitor\'s', () => {
    // US-F4
    it('puts them in place of the visitor\'s, and saves them', () => {
        labels.toggle('x', 'added');
        labels.toggle('y', 'ignored');
        labels.replace({ added: ['a', 'b'], ignored: [] });
        expect(labels.current()).toEqual({ added: ['a', 'b'], ignored: [] });
        expect(storage.labels).toEqual({ added: ['a', 'b'], ignored: [] });
    });

    // US-F3c
    it('clears a label that what replaces them does not have', () => {
        labels.toggle('x', 'ignored');
        labels.replace({ added: ['a'] });
        expect(labels.current()).toEqual({ added: ['a'], ignored: [] });
    });

    // US-F4
    it('still replaces them on the page, and does not throw, when the browser does not keep them', () => {
        storage.saveFailure = 'quota';
        expect(() => labels.replace({ added: ['a'], ignored: [] })).not.toThrow();
        expect(labels.current().added).toEqual(['a']);
    });
});
