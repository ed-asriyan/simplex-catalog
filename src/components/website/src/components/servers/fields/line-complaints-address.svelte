<script lang="ts">
    // A server's complaints address, as the server gives it (US-B40, US-B56): the website alone decides how
    // to show it. An email address is a `mailto:` link (US-B55b); a URL is a link that opens in a new tab
    // (US-B55), but only for the schemes `https`, `http` and `simplex`, so a server's operator cannot make the
    // page run a `javascript:` URL; anything else is plain text, whatever it is.

    interface Props {
        address: string | null;
    }

    let { address }: Props = $props();

    const EMAIL = /^[^\s@:/]+@[^\s@:/]+\.[^\s@:/]+$/;
    const LINK_SCHEMES = ['https:', 'http:', 'simplex:'];

    type Shown =
        | { kind: 'none' }
        | { kind: 'email'; href: string; text: string }
        | { kind: 'url'; href: string; text: string }
        | { kind: 'text'; text: string };

    const show = function (address: string | null): Shown {
        const text = address ?? '';
        if (text.trim() === '') {
            return { kind: 'none' };
        }
        if (EMAIL.test(text)) {
            return { kind: 'email', href: `mailto:${text}`, text };
        }
        try {
            const url = new URL(text);
            if (LINK_SCHEMES.includes(url.protocol)) {
                return { kind: 'url', href: text, text };
            }
        } catch {
            // not a URL: shown as text
        }
        return { kind: 'text', text };
    };

    let shown = $derived(show(address));
</script>

{#if shown.kind === 'none'}
    <span class="uk-text-muted">Not specified</span>
{:else if shown.kind === 'email'}
    <a class="complaints-address" href={shown.href} title={shown.text}>{shown.text}</a>
{:else if shown.kind === 'url'}
    <a class="complaints-address" href={shown.href} target="_blank" rel="noopener noreferrer" title={shown.text}>{shown.text}</a>
{:else}
    <span class="complaints-address" title={shown.text}>{shown.text}</span>
{/if}

<style>
    /* An address longer than its cell is cut with `…`, whole on hover, so it never widens the server's table
       past the screen; the cell is kept from growing by the page (`.complaints-address-cell`). */
    .complaints-address {
        display: block;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }
</style>
