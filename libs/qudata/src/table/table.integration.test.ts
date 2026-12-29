import { mkdtemp, readdir, rm } from 'node:fs/promises';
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

test('another handle reads inserted rows sorted by id, keys as declared', async () => {
    await defineTasks()
        .insert([
            { id: 'b', title: 'B', estimate: 2 },
            { estimate: 1, id: 'a', title: 'A' },
        ])
        .execute();
    expect(JSON.stringify(await defineTasks().selectAll().execute())).toBe(
        JSON.stringify([
            { id: 'a', title: 'A', estimate: 1 },
            { id: 'b', title: 'B', estimate: 2 },
        ]),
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
