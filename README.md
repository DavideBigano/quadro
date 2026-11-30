# quadro

A general-purpose framework for building apps.

> **Status: early work in progress.** Nothing is published yet, and the APIs
> below are the planned design. They may change.

## Packages

| Package                         | Path          | What it is                                                               |
| ------------------------------- | ------------- | ------------------------------------------------------------------------ |
| [`@quapps/qudata`](libs/qudata) | `libs/qudata` | Data layer: typed, file-backed tables queried with a Kysely-like builder |
| [`@quapps/quadro`](apps/quadro) | `apps/quadro` | CLI: discovers a quadro project and reads/writes its tables              |

## Data layer (planned)

Define a table from an [arktype](https://arktype.io) type and query it. You
don't need to initialize anything first. Rows live in a plain JSON array at
`.quadro/<table>.json`.

```ts
import { type } from 'arktype';
import { createTable } from '@quapps/qudata';

const User = type({ id: 'string', name: 'string', 'age?': 'number.integer' });
const users = createTable('users', User);

await users.insert({ id: '1', name: 'Ada', age: 36 }).execute();

const adults = await users
    .select(['id', 'name'])
    .where('age', '>=', 18)
    .orderBy('name')
    .execute(); // { id: string; name: string }[]
```

- **Self-describing tables.** The first write saves the table's shape next to
  its data (`users.schema.json`). If a table's shape changes, quadro raises an
  error instead of overwriting the existing data.
- **Safe writes.** A lockfile stops two processes from writing at once.
  Writes are atomic, so readers never see a half-written file.
- **Configurable location.** Tables are stored in `.quadro/` by default. To
  change it, add a `quadro.config.json` at the project root:

    ```json
    { "dataDir": "data" }
    ```

## CLI (planned)

`quadro` finds the nearest `.quadro/` or `quadro.config.json` by walking up
from the current directory, the way git finds a repository. It offers the same
read and write operations as the library. It reads each table's stored shape,
so it never needs to import your code.

```sh
quadro tables
quadro select users -w "age >= 18" --select id,name
quadro insert users '{"id": "2", "name": "Grace"}'
quadro update users --set '{"age": 37}' -w "id = 1"
quadro delete users -w "age < 18"
```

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
