# @quapps/qudata

Typed, file-backed tables for [quadro](https://github.com/DavideBigano/quadro).
Define a table in TypeScript, insert rows and read them back. Rows are stored
in a JSON file that you can read and diff in git.

> **Early work in progress.** The package is not on npm yet, and it doesn't
> protect your data in every case. Read [Limits](#limits) before you store
> anything you can't lose.

It is ESM only, needs Node 22 or later and has no runtime dependencies.

## Use a table

1. Define it. Nothing is written to disk yet.

    ```ts
    import { join } from 'node:path';
    import { defineTable } from '@quapps/qudata';

    const tasks = defineTable({
        name: 'tasks',
        location: join(import.meta.dirname, 'data'),
        columns: {
            id: 'text',
            title: 'text',
            estimate: 'integer',
        },
    });
    ```

2. Insert one row, or an array of rows. An array is added in a single write.

    ```ts
    await tasks
        .insert([
            { id: 'k3x9', title: 'Write the docs', estimate: 2 },
            { id: 'a7f2', title: 'Fix the build', estimate: 1 },
        ])
        .execute(); // { inserted: 2 }
    ```

3. Read every row, sorted by id, with keys in the same order as in the file.
   Each query reads the file again.

    ```ts
    const rows = await tasks.selectAll().execute();
    // [
    //     { estimate: 1, id: 'a7f2', title: 'Fix the build' },
    //     { estimate: 2, id: 'k3x9', title: 'Write the docs' },
    // ]
    ```

`selectAll` and `insert` are the only queries. They touch the disk only when
you call `execute()`.

## Definition rules

- `name` is made of lowercase letters, digits, `-` and `_`.
- `location` is the absolute path of a directory. It is created if missing.
- `columns` must include `id`, of type `text`.
- Every column is required in every row.

| Column type | TypeScript type |
| ----------- | --------------- |
| `text`      | `string`        |
| `integer`   | `number`        |
| `real`      | `number`        |

`defineTable` throws one `InvalidDefinitionError` for a definition that breaks
these rules. Its `problems` field lists every mistake.

The `Row` and `Insertable` types give you a table's row types:

```ts
import type { Row } from '@quapps/qudata';

type Task = Row<typeof tasks.columns>;
```

## Files on disk

The first query you execute creates two files in `location`, even if it is a
read:

- `tasks.json`: the rows, as a JSON array.
- `tasks.schema.json`: the columns and their types.

Both files are indented, with sorted keys, and rows are sorted by id. The same
rows always give the same bytes, and a new row shows up in a git diff as added
lines. A row added at the end also changes the line before it, which gains a
comma.

Prefer random ids. When two branches add rows with time-ordered ids, the rows
land in the same place and git reports a conflict.

If one of the two files is missing, the next query creates it again. A missing
rows file comes back empty; a missing schema file is rebuilt from the
definition.

## Limits

- **Concurrent writes lose data.** There is no lock. Run one insert at a time,
  from one process, and await each one before the next. The first query on a
  table is also a write, even if it is a select: it creates the files, and can
  erase a row inserted meanwhile. Await it before you start any other query.
- **Writes are not atomic.** Files are overwritten in place, so a crash or a
  read during a write can find a partial file.
- **Rows are not checked at runtime.** Only TypeScript checks them. A value of
  the wrong type is stored as it is.
- **Duplicate ids are accepted.** Inserting an existing id adds a second row.
- **Changed columns are not detected.** If you change `columns` on an existing
  table, reads return `undefined` for columns the stored rows don't have, and
  the next insert replaces the stored schema. The old rows are not converted.

## Errors

`InvalidDefinitionError` is the only quadro error thrown today. The package
also exports the other error classes, but nothing throws them yet.

File system errors are Node's own, with `table` and `path` added. A rows file
that isn't valid JSON fails with a `SyntaxError`.
