// The rules of the method's *Components and glue* that TypeScript does not keep, checked on the source of
// every component and app in TypeScript: a component is a directory of `src/components/` with `index.ts` and
// `ports.ts`, an app a directory of `src/apps/` with a composition root, `index.ts` or `main.ts`.
//
// - a component shows the outside only its ports (`ports.ts`) and how to make it (`new<Name>`), and its
//   modules import only one another and its packages; a pure one's code, its tests aside, imports no
//   package and reaches nothing but through its outbound port: neither the runtime, nor the network;
// - an app reaches a component through its `index` and its `ports` alone;
// - a component is tested from outside: its `tests/` make it by `new<Name>` and call every function of its
//   `Inbound`;
// - the glue decides nothing: a method of a class that implements an `Outbound` is one call of a provider.
//   The network halves (`glue/database.ts`, `glue/functions.ts`, `glue/http.ts`) and what they share
//   (`glue/result.ts`) are requests, and are not held to that;
// - the composition root decides nothing either, and a function answers a request by one call of its
//   component.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const SRC = path.resolve(import.meta.dirname, '../../src');

/** The components that use neither packages nor the outside world. */
const PURE = ['submissions'];

/** The components whose `Inbound` only the end-to-end tests play, and why. */
const TESTED_END_TO_END_ONLY: Record<string, string> = {
    website: 'its `Inbound` is `mount`, which needs a browser; its logic is tested inside it',
};

/** The glue's network halves and what they share: requests, not calls of a component. */
const NETWORK_HALVES = ['database.ts', 'functions.ts', 'http.ts', 'result.ts'];

/** What reaches outside: the runtime, the network or the machine. */
const IMPURE: [RegExp, string][] = [
    [/\bDeno\./, 'uses `Deno.`'],
    [/\bprocess\./, 'uses `process.`'],
    [/\bfetch\b/, 'uses `fetch`'],
    [/\bglobalThis\b/, 'uses `globalThis`'],
    [/\bXMLHttpRequest\b|\bWebSocket\b/, 'uses the network'],
];

/** What a piece of code that decides something has. */
const DECIDES = /\bif\b|\bswitch\b|\?\s|\bfor\b|\bwhile\b/;

const STRINGS_AND_COMMENTS = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;
/** The source without its comments. */
const withoutComments = (src: string) => src.replace(STRINGS_AND_COMMENTS, (_, str) => str ?? '');
/** The source without its comments and the text of its strings: what is left is code. */
const code = (src: string) => src.replace(STRINGS_AND_COMMENTS, (_, str) => (str ? str[0] + str[0] : ''));

const IMPORT =
    /\b(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g;
const importsOf = (src: string): string[] => [...withoutComments(src).matchAll(IMPORT)].map(m => m[1] ?? m[2] ?? m[3]);

const read = (file: string) => readFileSync(file, 'utf8');
const relative = (file: string) => path.relative(SRC, file);

/** Every source file under `dir`, but the packages. */
const sourcesOf = (dir: string): string[] =>
    existsSync(dir)
        ? readdirSync(dir, { withFileTypes: true, recursive: true })
            .filter(e => e.isFile() && /\.(ts|js|svelte)$/.test(e.name))
            .map(e => path.join(e.parentPath, e.name))
            .filter(f => !f.includes(`${path.sep}node_modules${path.sep}`))
            .sort()
        : [];

const dirsOf = (dir: string, has: (dir: string) => boolean): string[] =>
    readdirSync(dir, { withFileTypes: true })
        .filter(e => e.isDirectory())
        .map(e => path.join(dir, e.name))
        .filter(has)
        .sort();

const components = dirsOf(path.join(SRC, 'components'), d => ['index.ts', 'ports.ts'].every(f => existsSync(path.join(d, f))));
const rootOf = (app: string) => ['index.ts', 'main.ts'].map(f => path.join(app, f)).find(existsSync);
const apps = dirsOf(path.join(SRC, 'apps'), d => !existsSync(path.join(d, 'Cargo.toml')) && rootOf(d) !== undefined);

/** `submissions` → `newSubmissions`. */
const maker = (component: string) => 'new' + path.basename(component).replace(/(^|[-_])(\w)/g, (_, __, c) => c.toUpperCase());

/** The functions of an interface of a component's ports. */
const portFunctions = (component: string, name: string): string[] => {
    const body = read(path.join(component, 'ports.ts')).match(new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`))?.[1];
    return body === undefined ? [] : [...code(body).matchAll(/^\s+(\w+)\(/gm)].map(m => m[1]);
};

/** Where a relative import of `file` leads, without its extension. */
const target = (file: string, spec: string) => path.resolve(path.dirname(file), spec).replace(/\.ts$/, '');

test('there is code in TypeScript to check', () => {
    assert.ok(components.length > 0, 'no component in TypeScript');
    assert.ok(apps.length > 0, 'no app in TypeScript');
});

test("a component's modules import only one another and its packages; a pure one no package and no outside", () => {
    const problems = components.flatMap(component => {
        const name = path.basename(component);
        return sourcesOf(component).flatMap(file => {
            const isTest = file.includes(`${path.sep}tests${path.sep}`) || /\.test\.ts$/.test(file);
            const imports = importsOf(read(file)).flatMap(spec => {
                if (!spec.startsWith('.')) {
                    return PURE.includes(name) && !isTest ? [`${relative(file)}: imports the package '${spec}'`] : [];
                }
                return target(file, spec).startsWith(component + path.sep)
                    ? []
                    : [`${relative(file)}: imports '${spec}', which is not a module of the component`];
            });
            const outside = PURE.includes(name) && !isTest
                ? IMPURE.filter(([re]) => re.test(code(read(file)))).map(([, why]) => `${relative(file)}: ${why}`)
                : [];
            return [...imports, ...outside];
        });
    });
    assert.deepEqual(problems, []);
});

test('a component shows only its ports and how to make it', () => {
    for (const component of components) {
        const exported = [...code(read(path.join(component, 'index.ts'))).matchAll(/\bexport\s+(?:const|function|class|let|var)\s+(\w+)/g)]
            .map(m => m[1]);
        assert.deepEqual(exported, [maker(component)], `${relative(component)}/index.ts`);
        const ports = code(read(path.join(component, 'ports.ts')));
        assert.deepEqual([...ports.matchAll(/\bexport\s+(?!type\b|interface\b)(\w+)/g)].map(m => m[1]), [], `${relative(component)}/ports.ts`);
    }
});

test('an app reaches a component through its index and its ports alone', () => {
    const problems = apps.flatMap(app => sourcesOf(app).flatMap(file => importsOf(read(file)).flatMap(spec => {
        if (!spec.startsWith('.')) return [];
        const to = target(file, spec);
        const component = components.find(c => to.startsWith(c + path.sep));
        if (component) {
            return ['index', 'ports'].map(f => path.join(component, f)).includes(to) ? [] : [`${relative(file)}: imports '${spec}'`];
        }
        return to.startsWith(app + path.sep) || to.startsWith(path.join(SRC, 'components') + path.sep)
            ? []
            : [`${relative(file)}: imports '${spec}', which is neither the app's nor a component's`];
    })));
    assert.deepEqual(problems, []);
});

test('a component is tested through every function of its Inbound', () => {
    for (const component of components) {
        const name = path.basename(component);
        if (name in TESTED_END_TO_END_ONLY) continue;
        const functions = portFunctions(component, 'Inbound');
        assert.ok(functions.length > 0, `${name}: no Inbound`);
        const tests = sourcesOf(path.join(component, 'tests')).map(read).join('\n');
        assert.match(tests, new RegExp(`\\b${maker(component)}\\(`), `${name}: the tests make it by ${maker(component)}`);
        for (const fn of functions) assert.match(tests, new RegExp(`\\b${fn}\\b`), `${name}: Inbound.${fn} is never called`);
    }
});

test("the glue's Outbound is one call of a provider per function", () => {
    let glued = 0;
    const problems: string[] = [];
    for (const app of apps) {
        for (const file of sourcesOf(path.join(app, 'glue'))) {
            if (NETWORK_HALVES.includes(path.basename(file)) || /\.test\.ts$/.test(file)) continue;
            const src = code(read(file));
            for (const [, cls, body] of src.matchAll(/\bclass\s+(\w+)\s+implements\s+Outbound\s*\{([\s\S]*?)\n\}/g)) {
                for (const [, fn, impl] of body.matchAll(/\n {4}(\w+)\([^)]*\)[^{;]*\{([\s\S]*?)\n {4}\}/g)) {
                    if (fn === 'constructor') continue;
                    glued += 1;
                    if (!/^return this\.\w+\.\w+\([\w, ]*\);$/.test(impl.trim())) {
                        problems.push(`${relative(file)}: \`${cls}.${fn}\` is not one call of a provider`);
                    }
                }
            }
            if (DECIDES.test(src)) problems.push(`${relative(file)}: decides`);
        }
    }
    assert.deepEqual(problems, []);
    assert.ok(glued > 0, 'no glue found');
});

test('the composition root decides nothing, and a function answers a request by one call of its component', () => {
    for (const app of apps) {
        const root = rootOf(app)!;
        const src = code(read(root));
        assert.doesNotMatch(src, DECIDES, `${relative(root)} decides`);
        const instances = [...src.matchAll(/\bconst\s+(\w+)\s*=\s*new[A-Z]\w*\(/g)].map(m => m[1]);
        const made = [...src.matchAll(/\bnew[A-Z]\w*\(/g)].filter(m => components.some(c => maker(c) === m[0].slice(0, -1)));
        assert.ok(made.length > 0, `${relative(root)} makes no component`);
        if (/\bDeno\.serve\(/.test(src)) {
            assert.equal([...src.matchAll(/\bDeno\.serve\(/g)].length, 1, `${relative(root)}: one server`);
            const calls = instances.flatMap(i => [...src.matchAll(new RegExp(`\\b${i}\\.\\w+\\(`, 'g'))]);
            assert.equal(calls.length, 1, `${relative(root)}: a request is one call of the component`);
        }
    }
});
