# quadro

A general-purpose framework for building apps.

> **Status: early work in progress.** Nothing is published on npm yet. The data
> layer can define a table, insert rows and read them all back. The CLI has no
> commands.

## Packages

| Package                         | Path          | What it is                                            |
| ------------------------------- | ------------- | ----------------------------------------------------- |
| [`@quapps/qudata`](libs/qudata) | `libs/qudata` | Data layer: typed tables stored as JSON files         |
| [`@quapps/quadro`](apps/quadro) | `apps/quadro` | CLI: a placeholder that only prints its usage message |

## Data layer

Define a table in TypeScript and query it. There is nothing to set up first:
the first query creates the table's files.

```ts
import { join } from 'node:path';
import { defineTable } from '@quapps/qudata';

const users = defineTable({
    name: 'users',
    location: join(import.meta.dirname, 'data'),
    columns: { id: 'text', name: 'text', age: 'integer' },
});

await users.insert({ id: 'k3x9', name: 'Ada', age: 36 }).execute();

const everyone = await users.selectAll().execute();
// { id: string; name: string; age: number }[]
```

- **Readable files.** Rows live in `users.json`, sorted by id and indented, so
  changes are easy to read in a git diff.
- **Self-describing tables.** The columns and their types are saved next to the
  rows, in `users.schema.json`.
- **You choose the location.** Each table is stored in the directory its
  definition gives.

**Don't store data you can't lose yet.** Concurrent writes can overwrite each
other, and rows are not checked at runtime. See the
[full list of limits](libs/qudata/README.md#limits).

## Development

Requires Node ≥ 22 and pnpm 10.

```sh
pnpm install
pnpm build       # build all packages (Nx, cached)
pnpm test        # Vitest
pnpm typecheck
pnpm check       # Biome: format, sort imports, apply all fixes
```

This is an Nx monorepo: applications live in `apps/` and libraries in `libs/`.

## License

[GPL-3.0-or-later](LICENSE)
