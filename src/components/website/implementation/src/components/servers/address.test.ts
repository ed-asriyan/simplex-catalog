import { expect, it } from 'vitest';
import type { Server } from '@/ports';
import { addressOf, infoPageOf, shortHost } from './address';

const at = (host: string, country = 'DE') => ({ protocol: 'smp', identity: '64jc_Sfg=', host, country }) as Server;

// US-B6
it('makes the whole address of a server', () => {
    expect(addressOf(at('smp.example.com'))).toBe('smp://64jc_Sfg=@smp.example.com');
});

// US-B7
it('has the info page over HTTP on Tor, I2P and Yggdrasil, and over HTTPS on the internet', () => {
    expect(infoPageOf(at('smp.example.com'))).toBe('https://smp.example.com');
    expect(infoPageOf(at('smp.example.com', ''))).toBe('https://smp.example.com');
    for (const network of ['TOR', 'I2P', 'YGGDRASIL']) expect(infoPageOf(at('host', network))).toBe('http://host');
});

// US-B5
it('shows the last 30 characters of a host longer than that', () => {
    expect(shortHost(at('a'.repeat(30)))).toBe('a'.repeat(30));
    expect(shortHost(at(`xy${'a'.repeat(30)}`))).toBe(`…${'a'.repeat(30)}`);
});
