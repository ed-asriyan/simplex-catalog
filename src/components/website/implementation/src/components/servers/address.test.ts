import { expect, it } from 'vitest';
import type { Server } from '@/ports';
import { addressOf, hostOf, infoPageOf, shortHost } from './address';

const at = (host: string, over: Partial<Server> = {}): Server =>
    ({ protocol: 'smp', identity: '64jc_Sfg=', host, port: null, country: 'DE', ...over }) as Server;

// US-B5
it('writes the host alone for a server on the default port of its type', () => {
    expect(hostOf(at('smp.example.com'))).toBe('smp.example.com');
    expect(hostOf(at('xftp.example.com', { protocol: 'xftp' }))).toBe('xftp.example.com');
});

// US-B5, US-B40
it('writes the port after the host when it is not the default of its type', () => {
    expect(hostOf(at('smp.example.com', { port: 5224 }))).toBe('smp.example.com:5224');
    expect(hostOf(at('xftp.example.com', { protocol: 'xftp', port: 5223 }))).toBe('xftp.example.com:5223');
    expect(hostOf(at('[2001:db8::1]', { port: 5224 }))).toBe('[2001:db8::1]:5224');
});

// US-B6, US-B35, US-B40
it('makes the whole address of a server', () => {
    expect(addressOf(at('smp.example.com'))).toBe('smp://64jc_Sfg=@smp.example.com');
    expect(addressOf(at('xftp.example.com', { protocol: 'xftp' }))).toBe('xftp://64jc_Sfg=@xftp.example.com');
});

// US-B6, US-B35, US-B40
it('has the port in the address of a server only when it is not the default', () => {
    expect(addressOf(at('smp.example.com', { port: 5224 }))).toBe('smp://64jc_Sfg=@smp.example.com:5224');
    expect(addressOf(at('xftp.example.com', { protocol: 'xftp', port: 8443 }))).toBe('xftp://64jc_Sfg=@xftp.example.com:8443');
});

// US-B7
it('has the info page over HTTP on Tor, I2P and Yggdrasil, and over HTTPS on the internet', () => {
    expect(infoPageOf(at('smp.example.com'))).toBe('https://smp.example.com');
    expect(infoPageOf(at('smp.example.com', { country: '' }))).toBe('https://smp.example.com');
    for (const country of ['TOR', 'I2P', 'YGGDRASIL']) expect(infoPageOf(at('host', { country }))).toBe('http://host');
});

// US-B7, US-B40
it('has the info page at the port of the server, unwritten when it is the default', () => {
    expect(infoPageOf(at('smp.example.com', { port: 5224 }))).toBe('https://smp.example.com:5224');
    expect(infoPageOf(at('host', { port: 5224, country: 'TOR' }))).toBe('http://host:5224');
});

// US-B5
it('shows the last 30 characters of a host longer than that', () => {
    expect(shortHost(at('a'.repeat(30)))).toBe('a'.repeat(30));
    expect(shortHost(at(`xy${'a'.repeat(30)}`))).toBe(`…${'a'.repeat(30)}`);
});

// US-B5, US-B35, US-B40
it('writes the port after the last 30 characters of a longer host, and does not count it among them', () => {
    expect(shortHost(at('a'.repeat(30), { port: 5224 }))).toBe(`${'a'.repeat(30)}:5224`);
    expect(shortHost(at(`xy${'a'.repeat(30)}`, { port: 5224 }))).toBe(`…${'a'.repeat(30)}:5224`);
});
