import { builtinModules } from 'node:module';
import { defineConfig } from 'vitest/config';
import packageJson from './package.json' with { type: 'json' };

const externalPackages = Object.keys(packageJson.peerDependencies ?? {});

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
                id.startsWith('node:') ||
                builtinModules.includes(id) ||
                externalPackages.some(
                    (name) => id === name || id.startsWith(`${name}/`),
                ),
        },
    },
    test: {
        environment: 'node',
        passWithNoTests: true,
    },
});
