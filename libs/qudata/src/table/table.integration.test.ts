import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineTable } from '../index.js';

let location: string;

beforeEach(async () => {
    location = await mkdtemp(join(tmpdir(), 'qudata-table-'));
});

afterEach(async () => {
    await rm(location, { recursive: true });
});

/** Reads one of the test table's files as text. */
function readText(file: string): Promise<string> {
    return readFile(join(location, file), 'utf8');
}

/** Defines the table the tests use. */
function defineTasks() {
    return defineTable({
        name: 'tasks',
        location,
        columns: { id: 'text', title: 'text', estimate: 'integer' },
    });
}

test('defining a table and building queries creates no files', async () => {
    const tasks = defineTasks();
    tasks.selectAll();
    tasks.insert({ id: 'a', title: 'A', estimate: 1 });
    expect(await readdir(location)).toEqual([]);
});

test('the first select returns no rows', async () => {
    expect(await defineTasks().selectAll().execute()).toEqual([]);
});

test('the first select creates both files', async () => {
    await defineTasks().selectAll().execute();
    expect((await readdir(location)).sort()).toEqual([
        'tasks.json',
        'tasks.schema.json',
    ]);
});

test('insert returns how many rows it added', async () => {
    expect(
        await defineTasks()
            .insert([
                { id: 'b', title: 'B', estimate: 2 },
                { id: 'a', title: 'A', estimate: 1 },
            ])
            .execute(),
    ).toEqual({ inserted: 2 });
});

test('another handle reads inserted rows sorted by id, keys by name', async () => {
    await defineTasks()
        .insert([
            { id: 'b', title: 'B', estimate: 2 },
            { estimate: 1, id: 'a', title: 'A' },
        ])
        .execute();
    expect(JSON.stringify(await defineTasks().selectAll().execute())).toBe(
        JSON.stringify([
            { estimate: 1, id: 'a', title: 'A' },
            { estimate: 2, id: 'b', title: 'B' },
        ]),
    );
});

test('returned rows have the key order of the table file', async () => {
    const years = defineTable({
        name: 'years',
        location,
        columns: { id: 'text', b: 'real', 2024: 'real', 10: 'real', 9: 'real' },
    });
    await years.insert({ id: 'a', b: 1, 2024: 2, 10: 3, 9: 4 }).execute();
    expect(JSON.stringify(await years.selectAll().execute())).toBe(
        JSON.stringify(JSON.parse(await readText('years.json'))),
    );
});

test('insert keeps the rows already stored', async () => {
    const tasks = defineTasks();
    await tasks.insert({ id: 'a', title: 'A', estimate: 1 }).execute();
    await tasks.insert({ id: 'b', title: 'B', estimate: 2 }).execute();
    expect(await tasks.selectAll().execute()).toHaveLength(2);
});

test('insert copies its rows when it is called', async () => {
    const tasks = defineTasks();
    const row = { id: 'a', title: 'A', estimate: 1 };
    const query = tasks.insert(row);
    row.title = 'changed';
    await query.execute();
    expect(await tasks.selectAll().execute()).toEqual([
        { id: 'a', title: 'A', estimate: 1 },
    ]);
});

test('an empty insert adds nothing', async () => {
    expect(await defineTasks().insert([]).execute()).toEqual({ inserted: 0 });
});

test('an empty insert creates both files', async () => {
    await defineTasks().insert([]).execute();
    expect(await readdir(location)).toHaveLength(2);
});

test('insert writes both files in canonical form', async () => {
    await defineTasks()
        .insert([
            { id: 'c', title: 'C', estimate: 3 },
            { id: 'a', title: 'A', estimate: 1 },
        ])
        .execute();
    expect([
        await readText('tasks.json'),
        await readText('tasks.schema.json'),
    ]).toEqual([
        `[
  {
    "estimate": 1,
    "id": "a",
    "title": "A"
  },
  {
    "estimate": 3,
    "id": "c",
    "title": "C"
  }
]
`,
        `{
  "columns": {
    "estimate": {
      "nullable": false,
      "type": "integer"
    },
    "id": {
      "nullable": false,
      "type": "text"
    },
    "title": {
      "nullable": false,
      "type": "text"
    }
  },
  "format": 1
}
`,
    ]);
});

test('inserting a row between two others only adds its lines', async () => {
    const tasks = defineTasks();
    await tasks
        .insert([
            { id: 'a', title: 'A', estimate: 1 },
            { id: 'c', title: 'C', estimate: 3 },
        ])
        .execute();
    const rowsBefore = (await readText('tasks.json')).split('\n');
    const shapeBefore = await readText('tasks.schema.json');
    await tasks.insert({ id: 'b', title: 'B', estimate: 2 }).execute();
    const rowsAfter = (await readText('tasks.json')).split('\n');
    // one row is 5 lines, and the first one starts on the second line
    expect(rowsAfter.toSpliced(6, 5)).toEqual(rowsBefore);
    expect(await readText('tasks.schema.json')).toBe(shapeBefore);
});

test('a query that already ran returns rows another handle added since', async () => {
    const query = defineTasks().selectAll();
    await query.execute();
    const row = { id: 'a', title: 'A', estimate: 1 };
    await defineTasks().insert(row).execute();
    expect(await query.execute()).toEqual([row]);
});

test('insert keeps rows another handle added since the last read', async () => {
    const tasks = defineTasks();
    await tasks.selectAll().execute();
    await defineTasks().insert({ id: 'a', title: 'A', estimate: 1 }).execute();
    await tasks.insert({ id: 'b', title: 'B', estimate: 2 }).execute();
    expect(await defineTasks().selectAll().execute()).toEqual([
        { id: 'a', title: 'A', estimate: 1 },
        { id: 'b', title: 'B', estimate: 2 },
    ]);
});

test('a select restores a deleted shape file and keeps the rows', async () => {
    const tasks = defineTasks();
    const row = { id: 'a', title: 'A', estimate: 1 };
    await tasks.insert(row).execute();
    const shapeBefore = await readText('tasks.schema.json');
    await rm(join(location, 'tasks.schema.json'));
    expect(await tasks.selectAll().execute()).toEqual([row]);
    expect(await readText('tasks.schema.json')).toBe(shapeBefore);
});

test('an insert recreates a deleted table file', async () => {
    const tasks = defineTasks();
    await tasks.insert({ id: 'a', title: 'A', estimate: 1 }).execute();
    await rm(join(location, 'tasks.json'));
    const row = { id: 'b', title: 'B', estimate: 2 };
    await tasks.insert(row).execute();
    expect(await tasks.selectAll().execute()).toEqual([row]);
});
