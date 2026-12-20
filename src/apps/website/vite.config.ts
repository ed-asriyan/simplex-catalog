/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import path from 'path';

const website = path.resolve(import.meta.dirname, '../../components/website');
const ports = path.resolve(import.meta.dirname, '../../ports/website');
const glue = path.resolve(import.meta.dirname, '../../glue/website');

// The website component's code is outside this app, with its own packages: `@` is its `src/`, and it is served
// and built from there; Svelte is the app's, so the compiler and the runtime are of one version. Its ports and
// the app's glue are outside it too, with no packages of their own: the glue's are the app's, and its tests are
// run from here.
export default defineConfig({
    plugins: [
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
            allow: ['.', website, ports, glue],
        },
    },
    test: {
        dir: glue,
    },
});
