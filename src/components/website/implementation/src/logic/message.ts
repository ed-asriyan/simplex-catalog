/**
 * A message's formatting as SimpleX writes it, read by `marked` and bent to SimpleX where CommonMark
 * differs: `*text*` is bold (US-C12). The result is data for the page to draw, so nothing a bot wrote is
 * ever read as HTML, and what the page has no drawing for is kept as written. The only addresses that become
 * links are `http`, `https` and `simplex:` ones a browser can open, with no user name before the host, which
 * would read as the host (US-C34). The characters that reorder text are dropped, so an address reads as it is.
 */
import { Marked, type Token, type Tokens } from 'marked';

type Format = 'text' | 'bold' | 'italic' | 'strike' | 'code';

export type Span =
    | { kind: Format; text: string }
    | { kind: 'link'; text: string; url: string };

export type Block =
    | { kind: 'paragraph' | 'heading' | 'quote'; spans: Span[] }
    | { kind: 'list'; ordered: boolean; start: number; items: Span[][] }
    | { kind: 'code'; text: string };

const SCHEME = /^<?(?:https?:\/\/|simplex:\/)/i;
const BIDI = /[\u202A-\u202E\u2066-\u2069]/g;
const CLOSED_FENCE = /^ {0,3}(`{3,}|~{3,})[^\n]*\n(?:[^\n]*\n)*? {0,3}\1[`~]*[ \t]*(?:\n|$)/;

/** The punctuation that ends a sentence, and a bracket the address did not open, are not the address's. */
function addressIn(found: string): string {
    let unopened = found.split(')').length - found.split('(').length;
    let end = found.length;
    for (; end > 0; end--) {
        const last = found[end - 1]!;
        if (last === ')' && unopened > 0) unopened--;
        else if (!'.,;:!?\'"*_~'.includes(last)) break;
    }
    return found.slice(0, end);
}

const marked = new Marked({
    gfm: true,
    tokenizer: {
        // A line under another does not make it a heading in SimpleX.
        lheading: () => undefined,
        // Backticks that are never closed are text, not a block to the end of the message.
        fences: src => (CLOSED_FENCE.test(src) ? false : undefined),
    },
    // `marked` finds bare web addresses itself, and not SimpleX's.
    extensions: [{
        name: 'simplex',
        level: 'inline',
        start: src => { const at = src.indexOf('simplex:/'); return at < 0 ? undefined : at; },
        tokenizer(src) {
            const found = /^simplex:\/[^\s<>]+/.exec(src);
            if (!found) return undefined;
            const url = addressIn(found[0]);
            return { type: 'link', raw: url, href: url, text: url, tokens: [{ type: 'text', raw: url, text: url }] };
        },
    }],
});

function canOpen({ raw, href }: Tokens.Link): boolean {
    // `[text](url)` names its address; a bare one is a link only when written with its scheme.
    if (!SCHEME.test(href) || (!raw.startsWith('[') && !SCHEME.test(raw)) || !URL.canParse(href)) return false;
    const { username, password } = new URL(href);
    return !username && !password;
}

/** The address as the browser will open it, a look-alike letter in its host spelled out (US-C34). */
export function addressOf(url: string): string {
    const { href } = new URL(url);
    return href.endsWith('/') && !url.endsWith('/') ? href.slice(0, -1) : href;
}

function spansOf(tokens: Token[]): Span[] {
    const spans: Span[] = [];
    const add = (kind: Format, text: string) => {
        const last = spans.at(-1);
        if (kind === 'text' && last?.kind === 'text') last.text += text;
        else if (text) spans.push({ kind, text });
    };
    const read = (tokens: Token[], format: Format) => {
        const inside = (token: Token, as: Format) => read((token as Tokens.Strong).tokens, format === 'text' ? as : format);
        for (const token of tokens) {
            switch (token.type) {
                case 'strong': inside(token, 'bold'); break;
                case 'em': inside(token, token.raw.startsWith('*') ? 'bold' : 'italic'); break;
                case 'del': inside(token, 'strike'); break;
                case 'codespan': add('code', (token as Tokens.Codespan).text); break;
                case 'br': add(format, '\n'); break;
                case 'escape': add(format, (token as Tokens.Escape).text); break;
                case 'link': {
                    const link = token as Tokens.Link;
                    if (canOpen(link)) spans.push({ kind: 'link', text: link.text, url: link.href });
                    else add(format, link.raw);
                    break;
                }
                case 'text': {
                    const { tokens: children, text } = token as Tokens.Text;
                    if (children) read(children, format);
                    else add(format, text);
                    break;
                }
                default: add(format, token.raw);
            }
        }
    };
    read(tokens, 'text');
    return spans;
}

/** The spans of what a quote or a list's item holds, its blocks each on a line of its own. */
function linesOf(tokens: Token[]): Span[] {
    const spans: Span[] = [];
    for (const block of tokens.flatMap(blockOf)) {
        if (spans.length) spans.push({ kind: 'text', text: '\n' });
        if (block.kind === 'code') spans.push({ kind: 'code', text: block.text });
        else spans.push(...(block.kind === 'list' ? block.items.flatMap((item, i) => (i ? [{ kind: 'text' as const, text: '\n' }, ...item] : item)) : block.spans));
    }
    return spans;
}

/** A list's items, those of the lists inside them after the item that holds them. */
function itemsOf(list: Tokens.List): Span[][] {
    return list.items.flatMap(item => [
        // A task's box is not drawn: it is kept as written, on the item's first line.
        [
            ...item.tokens.filter(token => token.type === 'checkbox').map(token => ({ kind: 'text' as const, text: token.raw })),
            ...linesOf(item.tokens.filter(token => token.type !== 'list' && token.type !== 'checkbox')),
        ],
        ...item.tokens.filter(token => token.type === 'list').flatMap(token => itemsOf(token as Tokens.List)),
    ]);
}

function blockOf(token: Token): Block[] {
    switch (token.type) {
        case 'space': return [];
        case 'paragraph': return [{ kind: 'paragraph', spans: spansOf((token as Tokens.Paragraph).tokens) }];
        case 'text': return [{ kind: 'paragraph', spans: spansOf([token]) }];
        case 'heading': return [{ kind: 'heading', spans: spansOf((token as Tokens.Heading).tokens) }];
        case 'blockquote': return [{ kind: 'quote', spans: linesOf((token as Tokens.Blockquote).tokens) }];
        case 'list': {
            const list = token as Tokens.List;
            return [{ kind: 'list', ordered: list.ordered, start: list.start === '' ? 1 : list.start, items: itemsOf(list) }];
        }
        case 'code':
            // Indented text is not code in SimpleX.
            if ((token as Tokens.Code).codeBlockStyle !== 'indented') return [{ kind: 'code', text: (token as Tokens.Code).text }];
    }
    return [{ kind: 'paragraph', spans: [{ kind: 'text', text: token.raw.replace(/\n+$/, '') }] }];
}

export function blocksOf(message: string): Block[] {
    const text = message.replace(BIDI, '');
    try {
        return marked.lexer(text).flatMap(blockOf);
    } catch {
        // Nesting deep enough overflows the reader's stack: the message is then shown as written.
        return [{ kind: 'paragraph', spans: [{ kind: 'text', text }] }];
    }
}
