/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

const website = path.resolve(import.meta.dirname, '../../components/website/implementation');
const ports = path.resolve(import.meta.dirname, '../../components/website/ports');

// The website component's implementation is outside this app, with its own packages: `@` is its `src/`, and it
// is served and built from there; Svelte is the app's, so the compiler and the runtime are of one version. Its
// ports are outside the app too, with no packages of their own. The app's glue is its `glue/`, whose tests are
// run from here.
export default defineConfig({
    plugins: [
        tailwindcss(),
        svelte(),
    ],
    publicDir: './static',
    resolve: {
        alias: {
            '@': path.join(website, 'src'),
        },
        dedupe: ['svelte'],
    },
    server: {
        fs: {
            allow: ['.', website, ports],
        },
    },
    test: {
        dir: 'glue',
    },
});
