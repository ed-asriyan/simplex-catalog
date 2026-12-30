/**
 * A message's formatting as SimpleX writes it, which is not CommonMark's: `*text*` is bold (US-C12).
 * The result is data for the page to draw, so nothing a bot wrote is ever read as HTML, and the only
 * addresses that become links are `http`, `https` and `simplex:` ones (US-C34). Formats do not nest,
 * as in SimpleX.
 */

export type Span =
    | { kind: 'text' | 'bold' | 'italic' | 'strike' | 'code'; text: string }
    | { kind: 'link'; text: string; url: string };

export type Block =
    | { kind: 'paragraph' | 'heading' | 'quote'; spans: Span[] }
    | { kind: 'list'; ordered: boolean; start: number; items: Span[][] }
    | { kind: 'code'; text: string };

const SCHEME = String.raw`(?:https?:\/\/|simplex:\/)`;
/** Text between two marks: on one line, with no space just inside them. */
const inside = (mark: string) => String.raw`(?!\s)[^${mark}\n]+(?<!\s)`;

const INLINE = new RegExp([
    String.raw`\\(?<escaped>[!-\/:-@\[-\x60{-~])`,
    '`(?<code>[^`\\n]+)`',
    String.raw`\[(?<label>[^\[\]\n]+)\]\((?<target>${SCHEME}(?:[^\s()]|\([^\s()]*\))+)\)`,
    String.raw`(?<bare>${SCHEME}[^\s<>]+)`,
    String.raw`\*\*(?<bold2>${inside('*')})\*\*`,
    String.raw`(?<![\p{L}\p{N}_])__(?<bold3>${inside('_')})__(?![\p{L}\p{N}_])`,
    String.raw`~~(?<strike2>${inside('~')})~~`,
    String.raw`(?<!\*)\*(?<bold>${inside('*')})\*(?!\*)`,
    String.raw`(?<![\p{L}\p{N}_])_(?<italic>${inside('_')})_(?![\p{L}\p{N}_])`,
    String.raw`(?<!~)~(?<strike>${inside('~')})~(?!~)`,
].join('|'), 'gu');

/** The punctuation that ends a sentence, and a bracket the address did not open, are not the address's. */
function addressIn(found: string): string {
    let url = found.replace(/[.,;:!?'"*_~]+$/, '');
    while (url.endsWith(')') && url.split('(').length < url.split(')').length) url = addressIn(url.slice(0, -1));
    return url;
}

function spansOf(line: string): Span[] {
    const spans: Span[] = [];
    let plain = '';
    let from = 0;
    const flush = () => {
        if (plain) spans.push({ kind: 'text', text: plain });
        plain = '';
    };
    for (const match of line.matchAll(INLINE)) {
        const g = match.groups!;
        plain += line.slice(from, match.index);
        from = match.index + match[0].length;
        if (g.escaped !== undefined) {
            plain += g.escaped;
            continue;
        }
        flush();
        if (g.label !== undefined) spans.push({ kind: 'link', text: g.label, url: g.target! });
        else if (g.bare !== undefined) {
            const url = addressIn(g.bare);
            spans.push({ kind: 'link', text: url, url });
            plain = g.bare.slice(url.length);
        }
        else if (g.code !== undefined) spans.push({ kind: 'code', text: g.code });
        else if (g.italic !== undefined) spans.push({ kind: 'italic', text: g.italic });
        else if ((g.strike ?? g.strike2) !== undefined) spans.push({ kind: 'strike', text: (g.strike ?? g.strike2)! });
        else spans.push({ kind: 'bold', text: (g.bold ?? g.bold2 ?? g.bold3)! });
    }
    plain += line.slice(from);
    flush();
    return spans;
}

const FENCE = /^\s*```/;
const HEADING = /^#{1,6}[ \t]+(.+)$/;
const ITEM = /^\s*(?:[-*+]|(\d{1,9})[.)])[ \t]+(.+)$/;
const QUOTE = /^>[ \t]?(.*)$/;

export function blocksOf(message: string): Block[] {
    const lines = message.replace(/\r\n?/g, '\n').split('\n');
    const blocks: Block[] = [];
    let paragraph: string[] = [];
    const end = () => {
        const text = paragraph.join('\n').replace(/^\n+|\n+$/g, '');
        if (text) blocks.push({ kind: 'paragraph', spans: spansOf(text) });
        paragraph = [];
    };
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;
        const closing = FENCE.test(line) ? lines.findIndex((l, j) => j > i && FENCE.test(l)) : -1;
        const heading = HEADING.exec(line);
        const item = ITEM.exec(line);
        const quote = QUOTE.exec(line);
        if (closing >= 0) {
            end();
            blocks.push({ kind: 'code', text: lines.slice(i + 1, closing).join('\n') });
            i = closing;
        } else if (heading) {
            end();
            blocks.push({ kind: 'heading', spans: spansOf(heading[1]!) });
        } else if (item) {
            end();
            const ordered = item[1] !== undefined;
            const last = blocks.at(-1);
            if (last?.kind === 'list' && last.ordered === ordered) last.items.push(spansOf(item[2]!));
            else blocks.push({ kind: 'list', ordered, start: Number(item[1] ?? 1), items: [spansOf(item[2]!)] });
        } else if (quote) {
            end();
            const quoted = [quote[1]!];
            while (QUOTE.test(lines[i + 1] ?? '')) quoted.push(QUOTE.exec(lines[++i]!)![1]!);
            blocks.push({ kind: 'quote', spans: spansOf(quoted.join('\n')) });
        } else {
            paragraph.push(line);
        }
    }
    end();
    return blocks;
}
