import { replace } from "@mateothegreat/svelte5-router";
import moment from "moment";

export const convertUTCDateToLocalDate = function (date: Date): Date {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000);
};

/** The names and the marks of the networks a server can be reached over, where a country's would be. */
export const NETWORKS: Record<string, { name: string; mark: string }> = {
    TOR: { name: 'Tor', mark: '🧅' },
    YGGDRASIL: { name: 'Yggdrasil', mark: '🌿' },
    I2P: { name: 'I2P', mark: '🧄' },
};

export const countryCodeToName = function (code: string): string {
    if (NETWORKS[code]) return NETWORKS[code].name;
    if (code) {
        try {
            code = new Intl.DisplayNames(['en'], {
              type: 'region',
            }).of(code) || code;
        } catch {
        }
    }
    return code;
};

export const getFlagEmoji = function (code: string): string {
    if (!code) return '';
    if (NETWORKS[code]) return NETWORKS[code].mark;
    return String.fromCodePoint(...[...code.toUpperCase()].map(char => 127397 + char.charCodeAt(0)));
};

/** The flag and the name of a location, `🇩🇪 Germany`; empty for none. */
export const locationText = (code: string): string => code ? `${getFlagEmoji(code)} ${countryCodeToName(code)}` : '';

/** `2 hours ago`. */
export const ago = (date: Date): string => moment(convertUTCDateToLocalDate(date)).fromNow();

/** The exact date and time, for what `ago` reads on hover. */
export const exact = (date: Date): string => convertUTCDateToLocalDate(date).toLocaleString();

/** `1 server`, `37 servers`. */
export const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** What a query's value may hold as it is after the `#`, so an address with filters reads as it is written (epic E). */
const PLAIN: Record<string, string> = { '%3A': ':', '%3B': ';', '%2C': ',', '%7C': '|' };

const encode = (value: string): string => encodeURIComponent(value).replace(/%3A|%3B|%2C|%7C/g, code => PLAIN[code]);

/** What the page's address says after its `?`, each value as it was given. */
export const queryParams = (): Record<string, string> => Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] ?? ''));

/** The id in the address of the page of one thing, `/#/servers/<id>`; `null` when it cannot be one of the catalog's. */
export const idInAddress = (): string | null => {
    const id = decodeURIComponent(location.hash.split('?')[0].split('/')[2] ?? '');
    return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? id : null;
};

/** Puts these in the page's address beside what it has; an empty one is taken out of it. */
export const setQueryParam = function (changed: Record<string, string>): void {
    const text = Object.entries({ ...queryParams(), ...changed })
        .filter(([, value]) => value !== '')
        .map(([name, value]) => `${encodeURIComponent(name)}=${encode(value)}`)
        .join('&');
    replace(`/${location.hash.split('?')[0]}${text ? `?${text}` : ''}`);
};
