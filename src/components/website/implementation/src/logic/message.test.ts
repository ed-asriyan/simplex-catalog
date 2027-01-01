// A bot's first message as data for its page. The tests read it only through what a visitor sees: the text of
// each format, the links and where they lead, and that nothing the bot wrote is lost.
import { describe, expect, it } from 'vitest';
import { blocksOf, type Block, type Span } from './message';

const spans = (block: Block): Span[] => (block.kind === 'list' ? block.items.flat() : block.kind === 'code' ? [] : block.spans);
const all = (message: string) => blocksOf(message).flatMap(spans);
const of = (kind: Span['kind'], message: string) => all(message).filter(span => span.kind === kind).map(span => span.text);
const links = (message: string) => all(message).flatMap(span => (span.kind === 'link' ? [[span.text, span.url]] : []));
const blocks = (kind: Block['kind'], message: string) => blocksOf(message).filter(block => block.kind === kind);
const shown = (message: string) =>
    blocksOf(message).map(block => (block.kind === 'code' ? block.text : spans(block).map(span => span.text).join(''))).join('\n');

describe('formatting', () => {
    // US-C12
    it('reads the marks of SimpleX, one asterisk being bold, and drops them', () => {
        const message = '*Bold* and **bolder** __too__, _slanted_, ~struck~ ~~out~~ and `typed`.';
        expect(of('bold', message)).toEqual(['Bold', 'bolder', 'too']);
        expect(of('italic', message)).toEqual(['slanted']);
        expect(of('strike', message)).toEqual(['struck', 'out']);
        expect(of('code', message)).toEqual(['typed']);
        expect(shown(message)).toBe('Bold and bolder too, slanted, struck out and typed.');
    });

    // US-C12
    it('reads headings, lists, quotes and blocks of code', () => {
        const message = '# Heading\n\n- One\n- Two\n\n1. First\n\n> Quoted\n> twice\n\n```\n/start *now*\n```';
        expect(blocksOf(message).map(block => block.kind)).toEqual(['heading', 'list', 'list', 'quote', 'code']);
        expect(blocks('list', message)).toMatchObject([{ ordered: false }, { ordered: true }]);
        expect(shown(message)).toBe('Heading\nOneTwo\nFirst\nQuoted\ntwice\n/start *now*');
    });

    // US-C12
    it('keeps the line breaks', () => {
        expect(shown('Hi!\nSend /help.')).toBe('Hi!\nSend /help.');
    });

    // US-C12
    it('shows as written what is no formatting', () => {
        for (const message of ['snake_case_name', '2 * 3 * 4', '* not bold *', 'an *unclosed mark', '<b>bold</b>']) {
            expect(shown(message).replace(/^ /, '')).toBe(message.replace(/^\* /, ''));
            expect(of('bold', message)).toEqual([]);
            expect(of('italic', message)).toEqual([]);
        }
        expect(shown('\\*stars\\*')).toBe('*stars*');
    });

    // US-C12: a line that starts with three backticks and ends with them is a line of code, not the start of a
    // block, so what is on it and after it stays.
    it('loses nothing of a line that has backticks on both its sides', () => {
        const message = '```Run this first```\nkeep\n```and this too```';
        for (const part of ['Run this first', 'keep', 'and this too']) expect(shown(message)).toContain(part);
    });
});

describe('links', () => {
    // US-C37
    it('makes a link of `[text](url)` and of a bare address', () => {
        expect(links('[Our rules](https://example.com/rules) or https://example.org/docs.')).toEqual([
            ['Our rules', 'https://example.com/rules'],
            ['https://example.org/docs', 'https://example.org/docs'],
        ]);
        expect(links('simplex:/a#key and (http://example.com/a_(b))')).toEqual([
            ['simplex:/a#key', 'simplex:/a#key'],
            ['http://example.com/a_(b)', 'http://example.com/a_(b)'],
        ]);
    });

    // US-C37. A rule no story states: only web and SimpleX addresses are links, as a `javascript:` one would run
    // in the catalog's page.
    it('makes no link of another scheme', () => {
        const message = '[x](javascript:alert(1)) [y](data:text/html,z) file:///etc/passwd';
        expect(links(message)).toEqual([]);
        expect(shown(message)).toBe(message);
    });

    // US-C37: a link leads somewhere, so what no browser can open is none.
    it('makes no link of an address that cannot be opened', () => {
        expect(links('[empty](https://[) and https://[')).toEqual([]);
    });

    // US-C37. A rule no story states: whatever a bot writes is drawn, as one message must not take its page down.
    it('reads a very long run of brackets', () => {
        expect(links(`https://a.com/${')'.repeat(50_000)}`)).toEqual([['https://a.com/', 'https://a.com/']]);
    });
});
