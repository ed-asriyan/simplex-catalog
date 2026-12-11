import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import path from 'path';

const website = path.resolve(import.meta.dirname, '../../components/website');

// The website component's code is outside this app, with its own packages: `@` is its `src/`, and it is served
// and built from there; Svelte is the app's, so the compiler and the runtime are of one version.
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
            allow: ['.', website],
        },
    },
});
