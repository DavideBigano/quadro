import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: {
        conditions: ['@quapps/source'],
    },
    ssr: {
        noExternal: true,
    },
    build: {
        target: 'node22',
        ssr: 'src/main.ts',
        sourcemap: true,
        rollupOptions: {
            output: {
                entryFileNames: 'quadro.js',
                banner: '#!/usr/bin/env node',
            },
        },
    },
    test: {
        environment: 'node',
        passWithNoTests: true,
    },
});
