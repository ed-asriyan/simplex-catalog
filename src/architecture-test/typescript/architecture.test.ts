// The rules of the method's *Components and glue* that TypeScript does not keep, checked on the source of
// every module of the project in TypeScript: a component is a directory of `src/components/`, its ports
// `ports/` with `ports.ts` and its implementation `implementation/` with `index.ts`; an app is a directory of
// `src/apps/` with a composition root, `index.ts` or `main.ts`, and its glue is its `glue/`; in the Supabase
// project (`supabase/functions/`) each function's `index.ts` is a composition root, and the glue is `_shared/`,
// the one directory there that Supabase does not take for a function.
//
// - a component is its `ports/` and its `implementation/` and nothing else, whatever the language, but for the
//   components without ports (`WITHOUT_PORTS`); its implementation is in TypeScript if and only if its ports are;
// - the ports are `ports.ts` alone, which imports nothing of the project and has types and interfaces only;
// - an implementation's modules import only one another, its own ports and its packages; a pure one's code, its
//   tests aside, imports no package and reaches nothing but through its outbound port: neither the runtime,
//   nor the network;
// - a component shows the outside only how to make it (`new<Name>`, in `index.ts`), which only hands what it is
//   given to the implementation, by one call;
// - the glue imports only the ports and its own modules: it names no implementation;
// - an app reaches a component through its implementation's `index` alone, and imports only the ports and its
//   own modules besides;
// - a component is tested from outside: its `tests/` make it by `new<Name>` and call every function of its
//   `Inbound`;
// - the glue decides nothing: a method of a class that implements an `Outbound` is one call of a provider.
//   The network halves (`database.ts`, `functions.ts` and `http.ts` of an app's glue) and what they share
//   (`result.ts`) are requests, and are not held to that;
// - the composition root decides nothing either, and a function answers a request by one call of its
//   component.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const SRC = path.resolve(import.meta.dirname, '../..');

/** The components that have no ports and no implementation, and why. */
const WITHOUT_PORTS: Record<string, string> = {
    database: "it is SQL: its migrations and pgTAP tests; its inbound port is PostgREST's API of what the " +
        'policies let each role reach, which no module can declare',
};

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

/** Every directory of `src/components/`, the components without ports among them. */
const componentDirs = dirsOf(path.join(SRC, 'components'), () => true);
/** The implementations in TypeScript: `src/components/<name>/implementation/`, with `index.ts`. */
const components = componentDirs.map(d => path.join(d, 'implementation')).filter(d => existsSync(path.join(d, 'index.ts')));
/** The ports in TypeScript: `src/components/<name>/ports/`, with `ports.ts`. */
const ports = componentDirs.map(d => path.join(d, 'ports')).filter(d => existsSync(path.join(d, 'ports.ts')));
/** The functions of an app that is a Supabase project, their glue `_shared/` among them. */
const functionsOf = (app: string) => path.join(app, 'supabase', 'functions');
/** An app's composition roots: its `index.ts` or `main.ts`, or the `index.ts` of each of its functions. */
const rootsOf = (app: string): string[] => existsSync(functionsOf(app))
    ? dirsOf(functionsOf(app), d => path.basename(d) !== '_shared').map(d => path.join(d, 'index.ts'))
    : ['index.ts', 'main.ts'].map(f => path.join(app, f)).filter(f => existsSync(f)).slice(0, 1);
const apps = dirsOf(path.join(SRC, 'apps'), d => !existsSync(path.join(d, 'Cargo.toml')) && rootsOf(d).length > 0);
/** Each app's glue: its `glue/`, or its functions' `_shared/`. */
const glues = apps.flatMap(app => [path.join(app, 'glue'), path.join(functionsOf(app), '_shared')]).filter(d => existsSync(d));

/** The name of the component that an implementation or ports directory is of. */
const nameOf = (dir: string) => path.basename(path.dirname(dir));

/** A component's ports: `src/components/<name>/ports/ports.ts`, without its extension. */
const portsOf = (component: string) => path.join(path.dirname(component), 'ports', 'ports');

/** `submissions` → `newSubmissions`. */
const maker = (component: string) => 'new' + nameOf(component).replace(/(^|[-_])(\w)/g, (_, __, c) => c.toUpperCase());

/** The functions of an interface of a component's ports. */
const portFunctions = (component: string, name: string): string[] => {
    const body = read(portsOf(component) + '.ts').match(new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`))?.[1];
    return body === undefined ? [] : [...code(body).matchAll(/^\s+(\w+)\(/gm)].map(m => m[1]);
};

/** Where a relative import of `file` leads, without its extension. */
const target = (file: string, spec: string) => path.resolve(path.dirname(file), spec).replace(/\.ts$/, '');

test('there is code in TypeScript to check', () => {
    assert.ok(components.length > 0, 'no component in TypeScript');
    assert.ok(glues.length > 0, 'no glue in TypeScript');
    assert.ok(apps.length > 0, 'no app in TypeScript');
});

test('a component is its ports and its implementation, and nothing else', () => {
    for (const dir of componentDirs) {
        const name = path.basename(dir);
        if (name in WITHOUT_PORTS) continue;
        assert.deepEqual(readdirSync(dir).sort(), ['implementation', 'ports'],
            `components/${name} is its ports/ and its implementation/, and nothing else`);
    }
    assert.deepEqual(components.map(nameOf), ports.map(nameOf),
        'an implementation in TypeScript (index.ts) without its ports.ts, or a ports.ts without its implementation');
});

test('the ports are ports.ts alone, which imports nothing of the project and has types and interfaces only', () => {
    for (const dir of ports) {
        const name = relative(dir);
        assert.deepEqual(readdirSync(dir), ['ports.ts'], `${name}: the ports are one file, ports.ts`);
        const src = read(path.join(dir, 'ports.ts'));
        assert.deepEqual(importsOf(src).filter(spec => spec.startsWith('.')), [], `${name} imports the project`);
        assert.deepEqual([...code(src).matchAll(/\bexport\s+(?!type\b|interface\b)(\w+)/g)].map(m => m[1]), [],
            `${name}: something other than a type or an interface`);
        assert.doesNotMatch(code(src), /\b(?:function|class|enum)\b|=>\s*\{/, `${name}: code in the ports`);
    }
});

test("an implementation's modules import only one another, its own ports and its packages; a pure one no package and no outside", () => {
    const problems = components.flatMap(component => {
        const name = nameOf(component);
        return sourcesOf(component).flatMap(file => {
            const isTest = file.includes(`${path.sep}tests${path.sep}`) || /\.test\.ts$/.test(file);
            const imports = importsOf(read(file)).flatMap(spec => {
                if (!spec.startsWith('.')) {
                    return PURE.includes(name) && !isTest ? [`${relative(file)}: imports the package '${spec}'`] : [];
                }
                const to = target(file, spec);
                return to.startsWith(component + path.sep) || to === portsOf(component)
                    ? []
                    : [`${relative(file)}: imports '${spec}', which is neither a module of the implementation nor its ports`];
            });
            const outside = PURE.includes(name) && !isTest
                ? IMPURE.filter(([re]) => re.test(code(read(file)))).map(([, why]) => `${relative(file)}: ${why}`)
                : [];
            return [...imports, ...outside];
        });
    });
    assert.deepEqual(problems, []);
});

/**
 * What `new<Name>` does: its parameters, and the call its body is, `return f(a, b);`, `=> new F(a)`, … `undefined`
 * when it is not found.
 */
const makerOf = (src: string, name: string): { params: string[]; call: string } | undefined => {
    const m = src.match(new RegExp(
        `\\bexport\\s+(?:function\\s+${name}\\s*\\(([^)]*)\\)[^{]*\\{([\\s\\S]*)\\}|const\\s+${name}\\s*=\\s*\\(([^)]*)\\)[^=]*=>([\\s\\S]*?);)`));
    if (!m) return undefined;
    const params = (m[1] ?? m[3]).split(',').map(p => p.split(':')[0].trim()).filter(Boolean);
    const body = (m[2] ?? m[4]).trim();
    return { params, call: m[2] !== undefined ? body.replace(/^return\s+/, '').replace(/;$/, '').trim() : body };
};

test('a component shows only how to make it, which hands what it is given to the implementation, by one call', () => {
    for (const component of components) {
        const src = code(read(path.join(component, 'index.ts')));
        const exported = [...src.matchAll(/\bexport\s+(?:const|function|class|let|var|enum)\s+(\w+)/g)].map(m => m[1]);
        assert.deepEqual(exported, [maker(component)], `${relative(component)}/index.ts`);
        const made = makerOf(src, maker(component));
        assert.ok(made, `${relative(component)}/index.ts: ${maker(component)} not found`);
        const call = made.call.match(/^(?:new\s+)?[\w.]+\(([^()]*)\)$/);
        const args = call?.[1].split(',').map(a => a.trim()).filter(Boolean);
        assert.deepEqual(args, made.params,
            `${relative(component)}/index.ts: ${maker(component)} does more than hand what it is given to the implementation, by one call`);
    }
});

test('the glue imports only the ports and its own modules: it names no implementation', () => {
    const problems = glues.flatMap(glue => sourcesOf(glue).flatMap(file => importsOf(read(file)).flatMap(spec => {
        if (!spec.startsWith('.')) return [];
        const to = target(file, spec);
        return to.startsWith(glue + path.sep) || ports.some(p => to === path.join(p, 'ports'))
            ? []
            : [`${relative(file)}: imports '${spec}', which is neither the ports nor the glue's own`];
    })));
    assert.deepEqual(problems, []);
});

test("an app reaches a component through its implementation's index alone, and imports only the ports and its own modules besides", () => {
    const problems = apps.flatMap(app => sourcesOf(app).flatMap(file => importsOf(read(file)).flatMap(spec => {
        if (!spec.startsWith('.')) return [];
        const to = target(file, spec);
        const component = components.find(c => to.startsWith(c + path.sep));
        if (component) return to === path.join(component, 'index') ? [] : [`${relative(file)}: imports '${spec}'`];
        return to.startsWith(app + path.sep) || ports.some(p => to === path.join(p, 'ports'))
            ? []
            : [`${relative(file)}: imports '${spec}', which is neither the app's own, an implementation's index nor the ports`];
    })));
    assert.deepEqual(problems, []);
});

test('a component is tested through every function of its Inbound', () => {
    for (const component of components) {
        const name = nameOf(component);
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
    for (const glue of glues) {
        for (const file of sourcesOf(glue)) {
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
    for (const root of apps.flatMap(rootsOf)) {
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
