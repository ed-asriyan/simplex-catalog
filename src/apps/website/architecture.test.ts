// The rules of the method's *Components and glue* that TypeScript does not keep, checked on the source of the
// website app and of `website`, the component it is made of:
//
// - the component shows the outside only its ports (`ports.ts`) and how to make it (`newWebsite`), and imports
//   only its own modules and its packages; the app reaches it through those two files alone;
// - the glue's `Outbound` decides nothing: each of its functions is one call of the database's or the
//   functions' network half (`glue/database.ts`, `glue/functions.ts`), which hold the requests;
// - the composition root decides nothing either.
//
// `website`'s `Inbound` is `mount`, which only the end-to-end tests play; its logic is tested inside it.

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = import.meta.dirname;
const COMPONENT = path.resolve(APP, '../../components/website');

const STRINGS_AND_COMMENTS = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;
const withoutComments = (src: string) => src.replace(STRINGS_AND_COMMENTS, (_, str) => str ?? '');
const code = (src: string) => src.replace(STRINGS_AND_COMMENTS, (_, str) => (str ? str[0] + str[0] : ''));

const IMPORT =
    /\b(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g;
const importsOf = (src: string): string[] => [...withoutComments(src).matchAll(IMPORT)].map(m => m[1] ?? m[2] ?? m[3]);

const read = (file: string) => readFileSync(file, 'utf8');

/** Every source file under `dir`, but the packages. */
const sourcesOf = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true, recursive: true })
        .filter(e => e.isFile() && /\.(ts|js|svelte)$/.test(e.name))
        .map(e => path.join(e.parentPath, e.name))
        .filter(f => !f.includes(`${path.sep}node_modules${path.sep}`));

describe('architecture', () => {
    it('website imports only its own modules and its packages', () => {
        const problems = sourcesOf(COMPONENT).flatMap(file => importsOf(read(file)).flatMap(spec => {
            if (!spec.startsWith('.')) return [];
            const target = path.resolve(path.dirname(file), spec);
            return target.startsWith(COMPONENT + path.sep)
                ? []
                : [`${path.relative(COMPONENT, file)}: imports '${spec}', which is not a module of the component`];
        }));
        expect(problems).toEqual([]);
    });

    it('website shows only its ports and newWebsite', () => {
        const exported = [...code(read(path.join(COMPONENT, 'index.ts'))).matchAll(/\bexport\s+(?:const|function|class)\s+(\w+)/g)]
            .map(m => m[1]);
        expect(exported).toEqual(['newWebsite']);
        const ports = code(read(path.join(COMPONENT, 'ports.ts')));
        expect([...ports.matchAll(/\bexport\s+(?!type\b|interface\b)(\w+)/g)].map(m => m[1])).toEqual([]);
    });

    it('the app reaches website through its index and its ports alone', () => {
        const problems = sourcesOf(APP).flatMap(file => importsOf(read(file)).flatMap(spec => {
            const target = path.resolve(path.dirname(file), spec);
            const inside = spec.startsWith('.') && target.startsWith(COMPONENT + path.sep);
            const allowed = ['index', 'ports'].map(name => path.join(COMPONENT, name));
            return inside && !allowed.includes(target.replace(/\.ts$/, ''))
                ? [`${path.relative(APP, file)}: imports '${spec}'`]
                : [];
        }));
        expect(problems).toEqual([]);
    });

    it("the glue's Outbound is one call of a network half per function", () => {
        const src = code(read(path.join(APP, 'glue/website.ts')));
        const ports = read(path.join(COMPONENT, 'ports.ts'));
        const outbound = code(ports.match(/export interface Outbound \{([\s\S]*?)\n\}/)![1]);
        const functions = [...outbound.matchAll(/^\s+(\w+)\(/gm)].map(m => m[1]);
        expect(functions.length).toBeGreaterThan(0);
        for (const fn of functions) {
            const body = src.match(new RegExp(`\\n    ${fn}\\([^)]*\\)[^{]*\\{([\\s\\S]*?)\\n    \\}`))?.[1];
            expect(body, `Outbound.${fn} is implemented`).toBeDefined();
            expect(body!.trim(), `Outbound.${fn} is one call`).toMatch(/^return this\.(servers|bots|relays|functions)\.\w+\([\w, ]*\);$/);
        }
        expect(src).not.toMatch(/\bif\b|\bswitch\b|\?\s|\bfor\b|\bwhile\b/);
    });

    it('the composition root decides nothing', () => {
        const src = code(read(path.join(APP, 'main.ts')));
        expect(src).not.toMatch(/\bif\b|\bswitch\b|\?\s|\bfor\b|\bwhile\b/);
        expect([...src.matchAll(/\bnewWebsite\(/g)]).toHaveLength(1);
    });
});
