import { builtinModules } from 'node:module';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: {
        conditions: ['@quapps/source'],
    },
    build: {
        target: 'node22',
        sourcemap: true,
        lib: {
            entry: 'src/index.ts',
            formats: ['es'],
            fileName: 'index',
        },
        rollupOptions: {
            external: (id) =>
                id.startsWith('node:') || builtinModules.includes(id),
        },
    },
    test: {
        environment: 'node',
        passWithNoTests: true,
    },
});
