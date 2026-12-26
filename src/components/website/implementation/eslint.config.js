// The architecture check inside the website: its logic reaches outside only through its ports, so only the
// adapters (`src/adapters/`) may touch `fetch`, the browser's storage or its clipboard, and only
// `src/website.ts`, which makes the website, starts error reports. Nothing of it reaches the database or the
// functions but through the component's `Outbound`, so none of it imports their client. It is the only thing
// this lint checks.

import svelte from 'eslint-plugin-svelte';
import tseslint from 'typescript-eslint';

const where = 'only src/adapters/ and src/website.ts may';

const noDatabase = { group: ['@supabase/*'], message: 'Reach the database and the functions through the component\'s Outbound.' };

const restrictedImports = {
    patterns: [
        noDatabase,
        { group: ['@sentry/*'], message: `Error reports are started in src/website.ts alone: ${where} import them.` },
    ],
};

const restrictedGlobals = ['fetch', 'localStorage'].map(name => ({
    name,
    message: `Reach ${name} through an outbound port: ${where} use it.`,
}));

const restrictedProperties = ['fetch', 'localStorage'].flatMap(property =>
    ['window', 'globalThis', 'self'].map(object => ({
        object,
        property,
        message: `Reach ${property} through an outbound port: ${where} use it.`,
    })));

const clipboard = {
    message: `Reach the clipboard through an outbound port: ${where} use it.`,
};

export default [
    { ignores: ['dist/**', 'node_modules/**', '.svelte-kit/**'] },
    ...svelte.configs['flat/base'],
    // shadcn-svelte's files, which are not edited, turn off a rule of this plugin that this lint does not check.
    { plugins: { '@typescript-eslint': tseslint.plugin }, linterOptions: { reportUnusedDisableDirectives: 'off' } },
    { files: ['**/*.{ts,js}'], languageOptions: { parser: tseslint.parser } },
    { files: ['**/*.svelte'], languageOptions: { parserOptions: { parser: tseslint.parser } } },
    { files: ['**/*.svelte.ts'], languageOptions: { parser: tseslint.parser } },
    {
        files: ['**/*.{ts,js,svelte}'],
        rules: {
            'no-restricted-imports': ['error', { patterns: [noDatabase] }],
        },
    },
    {
        files: ['index.ts', 'src/**/*.{ts,js,svelte}'],
        ignores: ['src/adapters/**', 'src/website.ts'],
        rules: {
            'no-restricted-imports': ['error', restrictedImports],
            'no-restricted-globals': ['error', ...restrictedGlobals],
            'no-restricted-properties': ['error', ...restrictedProperties],
            'no-restricted-syntax': [
                'error',
                { selector: "MemberExpression[object.name='navigator'][property.name='clipboard']", ...clipboard },
                { selector: "MemberExpression[object.property.name='navigator'][property.name='clipboard']", ...clipboard },
            ],
        },
    },
];
