// The rules of the method's *Components and glue* that TypeScript does not keep, checked on the source of
// this function and of `submissions`, the component it is made of:
//
// - the component shows the outside only its ports (`ports.ts`) and how to make it (`newSubmissions`), and
//   reaches nothing but through its outbound port: its code imports only its own modules, and uses neither
//   the runtime, nor the network;
// - it is tested from outside: its tests make it by `newSubmissions` and call every function of its `Inbound`;
// - the function answers a request by one call of the component's inbound function, made on the glue.
//
// The same file is in every function.

import { assert, assertEquals } from 'jsr:@std/assert@1';

const APP = new URL('./', import.meta.url);
const NAME = APP.pathname.split('/').filter(Boolean).pop()!;
const COMPONENT = new URL('../../components/submissions/', import.meta.url);

const STRINGS_AND_COMMENTS = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;

/** The source without its comments. */
const withoutComments = (src: string) => src.replace(STRINGS_AND_COMMENTS, (_, str) => str ?? '');
/** The source without its comments and the text of its strings: what is left is code. */
const code = (src: string) => src.replace(STRINGS_AND_COMMENTS, (_, str) => (str ? str[0] + str[0] : ''));

const IMPORT =
  /\b(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g;
const importsOf = (src: string): string[] => [...withoutComments(src).matchAll(IMPORT)].map((m) => m[1] ?? m[2] ?? m[3]);

const read = (url: URL) => Deno.readTextFileSync(url);
const filesOf = (dir: URL): string[] =>
  [...Deno.readDirSync(dir)].filter((e) => e.isFile && e.name.endsWith('.ts')).map((e) => e.name).sort();

/** What reaches outside: the runtime, the network or the machine. */
const IMPURE: [RegExp, string][] = [
  [/\bDeno\./, 'uses `Deno.`'],
  [/\bfetch\b/, 'uses `fetch`'],
  [/\bglobalThis\b/, 'uses `globalThis`'],
  [/\bXMLHttpRequest\b|\bWebSocket\b/, 'uses the network'],
];

const problemsOfComponentFile = (name: string, src: string): string[] => {
  const problems: string[] = [];
  for (const spec of importsOf(src)) {
    if (!/^\.\.?\/[\w./-]+\.ts$/.test(spec) || spec.startsWith('../../')) {
      problems.push(`${name}: imports '${spec}', which is not a module of the component`);
    }
  }
  for (const [re, why] of IMPURE) if (re.test(code(src))) problems.push(`${name}: ${why}`);
  return problems;
};

Deno.test('architecture: submissions reaches nothing but through its outbound port', () => {
  const files = [
    ...filesOf(COMPONENT).map((f) => [f, new URL(f, COMPONENT)] as const),
    ...filesOf(new URL('src/', COMPONENT)).map((f) => [`src/${f}`, new URL(`src/${f}`, COMPONENT)] as const),
  ];
  assertEquals(files.flatMap(([name, url]) => problemsOfComponentFile(name, read(url))), []);
});

Deno.test('architecture: submissions shows only its ports and newSubmissions', () => {
  const exported = [...code(read(new URL('index.ts', COMPONENT))).matchAll(/\bexport\s+(?:const|function|class)\s+(\w+)/g)]
    .map((m) => m[1]);
  assertEquals(exported, ['newSubmissions']);
  const ports = code(read(new URL('ports.ts', COMPONENT)));
  assertEquals([...ports.matchAll(/\bexport\s+(?!type\b|interface\b)(\w+)/g)].map((m) => m[1]), []);
});

Deno.test('architecture: submissions is tested through every function of its Inbound', () => {
  const inbound = read(new URL('ports.ts', COMPONENT)).match(/export interface Inbound \{([\s\S]*?)\n\}/)![1];
  const functions = [...code(inbound).matchAll(/^\s+(\w+)\(/gm)].map((m) => m[1]);
  assert(functions.length > 0);
  const tests = filesOf(new URL('tests/', COMPONENT)).map((f) => read(new URL(`tests/${f}`, COMPONENT))).join('\n');
  assert(/\bnewSubmissions\(/.test(tests), 'the tests make the component by newSubmissions');
  for (const fn of functions) assert(new RegExp(`\\b${fn}\\b`).test(tests), `Inbound.${fn} is never called`);
});

Deno.test(`architecture: ${NAME} answers a request by one call of submissions`, () => {
  const src = read(new URL('index.ts', APP));
  for (const spec of importsOf(src)) {
    assert(
      /^(jsr:|\.\.\/\.\.\/components\/submissions\/index\.ts$|\.\/glue\/[\w-]+\.ts$)/.test(spec),
      `index.ts imports '${spec}', which is not the component, the glue or the runtime`,
    );
  }
  const body = code(src);
  assertEquals([...body.matchAll(/\bsubmissions\.(\w+)\(/g)].length, 1, 'one call of submissions');
  assertEquals([...body.matchAll(/\bDeno\.serve\(/g)].length, 1);
  assert(!/\bif\b|\bswitch\b|\?\s|\bfor\b|\bwhile\b/.test(body), 'index.ts decides nothing');
});
