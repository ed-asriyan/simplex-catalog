// The rules of the method's *Components and glue* that TypeScript does not keep, checked on the source of
// every module of the project in TypeScript: a component is a directory of `src/components/` with `index.ts`,
// its ports the directory of the same name of `src/ports/` with `ports.ts`, the glue of an app the directory of
// its name of `src/glue/`, and an app a directory of `src/apps/` with a composition root, `index.ts` or
// `main.ts`.
//
// - every component has its ports, of the same name, and every ports their component, whatever the language,
//   but for the components without ports (`WITHOUT_PORTS`);
// - the ports are `ports.ts` alone, which imports nothing of the project and has types and interfaces only;
// - a component's modules import only one another, its own ports and its packages; a pure one's code, its
//   tests aside, imports no package and reaches nothing but through its outbound port: neither the runtime,
//   nor the network;
// - a component shows the outside only how to make it (`new<Name>`, in `index.ts`), which only hands what it is
//   given to the implementation, by one call;
// - the glue imports only the ports and its own modules;
// - an app reaches a component through its `index` alone, and imports only the ports and its own glue
//   besides;
// - a component is tested from outside: its `tests/` make it by `new<Name>` and call every function of its
//   `Inbound`;
// - the glue decides nothing: a method of a class that implements an `Outbound` is one call of a provider.
//   The network halves (`database.ts`, `functions.ts` and `http.ts` of `src/glue/<app>/`) and what they share
//   (`result.ts`) are requests, and are not held to that;
// - the composition root decides nothing either, and a function answers a request by one call of its
//   component.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const SRC = path.resolve(import.meta.dirname, '../..');

/** The components that have no ports module, and why. */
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

const components = dirsOf(path.join(SRC, 'components'), d => existsSync(path.join(d, 'index.ts')));
const ports = dirsOf(path.join(SRC, 'ports'), d => existsSync(path.join(d, 'ports.ts')));
const glues = dirsOf(path.join(SRC, 'glue'), d => !existsSync(path.join(d, 'Cargo.toml')));
const rootOf = (app: string) => ['index.ts', 'main.ts'].map(f => path.join(app, f)).find(existsSync);
const apps = dirsOf(path.join(SRC, 'apps'), d => !existsSync(path.join(d, 'Cargo.toml')) && rootOf(d) !== undefined);

/** A component's ports: `src/ports/<name>/ports.ts`, without its extension. */
const portsOf = (component: string) => path.join(SRC, 'ports', path.basename(component), 'ports');

/** `submissions` → `newSubmissions`. */
const maker = (component: string) => 'new' + path.basename(component).replace(/(^|[-_])(\w)/g, (_, __, c) => c.toUpperCase());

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

test('every component has its ports, of the same name, and every ports their component', () => {
    const names = (kind: string) => dirsOf(path.join(SRC, kind), () => true).map(d => path.basename(d));
    const withPorts = names('components').filter(name => !(name in WITHOUT_PORTS));
    assert.deepEqual(withPorts, names('ports'), 'the directories of components/ and of ports/ are not the same');
    assert.deepEqual(components.map(c => path.basename(c)), ports.map(p => path.basename(p)),
        'a component in TypeScript (index.ts) without its ports.ts, or a ports.ts without its component');
});

test('the ports are ports.ts alone, which imports nothing of the project and has types and interfaces only', () => {
    for (const dir of ports) {
        const name = path.basename(dir);
        assert.deepEqual(readdirSync(dir), ['ports.ts'], `ports/${name}: the ports are one file, ports.ts`);
        const src = read(path.join(dir, 'ports.ts'));
        assert.deepEqual(importsOf(src).filter(spec => spec.startsWith('.')), [], `ports/${name} imports the project`);
        assert.deepEqual([...code(src).matchAll(/\bexport\s+(?!type\b|interface\b)(\w+)/g)].map(m => m[1]), [],
            `ports/${name}: something other than a type or an interface`);
        assert.doesNotMatch(code(src), /\b(?:function|class|enum)\b|=>\s*\{/, `ports/${name}: code in the ports`);
    }
});

test("a component's modules import only one another, its own ports and its packages; a pure one no package and no outside", () => {
    const problems = components.flatMap(component => {
        const name = path.basename(component);
        return sourcesOf(component).flatMap(file => {
            const isTest = file.includes(`${path.sep}tests${path.sep}`) || /\.test\.ts$/.test(file);
            const imports = importsOf(read(file)).flatMap(spec => {
                if (!spec.startsWith('.')) {
                    return PURE.includes(name) && !isTest ? [`${relative(file)}: imports the package '${spec}'`] : [];
                }
                const to = target(file, spec);
                return to.startsWith(component + path.sep) || to === portsOf(component)
                    ? []
                    : [`${relative(file)}: imports '${spec}', which is neither a module of the component nor its ports`];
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

test('the glue imports only the ports and its own modules', () => {
    const problems = glues.flatMap(glue => sourcesOf(glue).flatMap(file => importsOf(read(file)).flatMap(spec => {
        if (!spec.startsWith('.')) return [];
        const to = target(file, spec);
        return to.startsWith(glue + path.sep) || ports.some(p => to === path.join(p, 'ports'))
            ? []
            : [`${relative(file)}: imports '${spec}', which is neither the ports nor the glue's own`];
    })));
    assert.deepEqual(problems, []);
});

test('an app reaches a component through its index alone, and imports only the ports and its own glue besides', () => {
    const problems = apps.flatMap(app => sourcesOf(app).flatMap(file => importsOf(read(file)).flatMap(spec => {
        if (!spec.startsWith('.')) return [];
        const to = target(file, spec);
        const component = components.find(c => to.startsWith(c + path.sep));
        if (component) return to === path.join(component, 'index') ? [] : [`${relative(file)}: imports '${spec}'`];
        const ownGlue = path.join(SRC, 'glue', path.basename(app));
        return to.startsWith(app + path.sep) || to.startsWith(ownGlue + path.sep) || ports.some(p => to === path.join(p, 'ports'))
            ? []
            : [`${relative(file)}: imports '${spec}', which is neither the app's, a component's index, the ports nor its glue`];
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
