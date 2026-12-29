import {
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    rm,
    stat,
    symlink,
    utimes,
    writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { Shape } from '../shape/shape.js';
import { openStore } from './store.js';

const shape: Shape = {
    format: 1,
    columns: {
        id: { nullable: false, type: 'text' },
        title: { nullable: false, type: 'text' },
    },
};

const shapeText = `{
  "columns": {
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
`;

let directory: string;

beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'qudata-store-'));
});

afterEach(async () => {
    await rm(directory, { recursive: true });
});

/** Reads one of the test table's files as text. */
function readText(file: string): Promise<string> {
    return readFile(join(directory, file), 'utf8');
}

describe('readShape and readRows', () => {
    test('return undefined when the files are missing', async () => {
        const store = openStore(join(directory, 'missing'), 'tasks');
        expect([await store.readShape(), await store.readRows()]).toEqual([
            undefined,
            undefined,
        ]);
    });

    test('add the table and path to a file-system error', async () => {
        await mkdir(join(directory, 'tasks.json'));
        await expect(
            openStore(directory, 'tasks').readRows(),
        ).rejects.toMatchObject({
            code: 'EISDIR',
            table: 'tasks',
            path: join(directory, 'tasks.json'),
        });
    });
});

describe('create', () => {
    test('writes the shape file', async () => {
        await openStore(directory, 'tasks').create(shape);
        expect(await readText('tasks.schema.json')).toBe(shapeText);
    });

    test('writes an empty table file', async () => {
        await openStore(directory, 'tasks').create(shape);
        expect(await readText('tasks.json')).toBe('[]\n');
    });

    test('creates a missing location directory', async () => {
        await openStore(join(directory, 'a', 'b'), 'tasks').create(shape);
        expect((await readdir(join(directory, 'a', 'b'))).sort()).toEqual([
            'tasks.json',
            'tasks.schema.json',
        ]);
    });

    test('adds the table and path when it cannot create the directory', async () => {
        const location = join(directory, 'link');
        // a dangling link: files under it are missing, but mkdir fails
        await symlink(join(directory, 'missing'), location, 'junction');
        await expect(
            openStore(location, 'tasks').create(shape),
        ).rejects.toMatchObject({
            code: expect.any(String),
            table: 'tasks',
            path: location,
        });
    });

    test('leaves an existing table alone', async () => {
        await writeFile(join(directory, 'tasks.schema.json'), 'shape');
        await writeFile(join(directory, 'tasks.json'), 'rows');
        await openStore(directory, 'tasks').create(shape);
        expect([
            await readText('tasks.schema.json'),
            await readText('tasks.json'),
        ]).toEqual(['shape', 'rows']);
    });

    test('adds an empty table file to a lone shape', async () => {
        await writeFile(join(directory, 'tasks.schema.json'), 'shape');
        await openStore(directory, 'tasks').create(shape);
        expect([
            await readText('tasks.schema.json'),
            await readText('tasks.json'),
        ]).toEqual(['shape', '[]\n']);
    });

    test('adds the shape to lone rows without changing them', async () => {
        await writeFile(join(directory, 'tasks.json'), '[{"id":"a"}]');
        await openStore(directory, 'tasks').create(shape);
        expect([
            await readText('tasks.schema.json'),
            await readText('tasks.json'),
        ]).toEqual([shapeText, '[{"id":"a"}]']);
    });

    test('writes nothing when lone rows are refused', async () => {
        await writeFile(join(directory, 'tasks.json'), '[]');
        await openStore(directory, 'tasks')
            .create(shape, () => {
                throw new Error('refused');
            })
            .catch(() => {});
        expect(await readdir(directory)).toEqual(['tasks.json']);
    });

    test('rejects with the error that refused lone rows', async () => {
        await writeFile(join(directory, 'tasks.json'), '[]');
        await expect(
            openStore(directory, 'tasks').create(shape, () => {
                throw new Error('refused');
            }),
        ).rejects.toThrow('refused');
    });
});

describe('withWriteLock', () => {
    test('passes the current bytes of both files', async () => {
        const store = openStore(directory, 'tasks');
        await store.create(shape);
        const current = await store.withWriteLock(({ shape: bytes, rows }) => ({
            shape,
            rows: [],
            result: [bytes.toString(), rows.toString()],
        }));
        expect(current).toEqual([shapeText, '[]\n']);
    });

    test('writes the same bytes for rows and keys in any order', async () => {
        const store = openStore(directory, 'tasks');
        await store.create(shape);
        await store.withWriteLock(() => ({
            shape,
            rows: [
                { id: 'a', title: 'A' },
                { id: 'b', title: 'B' },
            ],
            result: undefined,
        }));
        const written = await readText('tasks.json');
        await store.withWriteLock(() => ({
            shape,
            rows: [
                { title: 'B', id: 'b' },
                { title: 'A', id: 'a' },
            ],
            result: undefined,
        }));
        expect(await readText('tasks.json')).toBe(written);
    });

    test('does not touch files whose bytes stay the same', async () => {
        const store = openStore(directory, 'tasks');
        await store.create(shape);
        const past = new Date('2026-01-01T00:00:00Z');
        await utimes(join(directory, 'tasks.json'), past, past);
        await utimes(join(directory, 'tasks.schema.json'), past, past);
        await store.withWriteLock(() => ({
            shape,
            rows: [],
            result: undefined,
        }));
        expect([
            (await stat(join(directory, 'tasks.json'))).mtime,
            (await stat(join(directory, 'tasks.schema.json'))).mtime,
        ]).toEqual([past, past]);
    });

    test('only adds lines when a row lands between two others', async () => {
        const store = openStore(directory, 'tasks');
        await store.create(shape);
        const first = { id: 'a', title: 'A' };
        const last = { id: 'c', title: 'C' };
        await store.withWriteLock(() => ({
            shape,
            rows: [first, last],
            result: undefined,
        }));
        const before = (await readText('tasks.json')).split('\n');
        await store.withWriteLock(() => ({
            shape,
            rows: [first, last, { id: 'b', title: 'B' }],
            result: undefined,
        }));
        const after = (await readText('tasks.json')).split('\n');
        // one row is 4 lines; removing them must give the old file back
        expect(after.toSpliced(5, 4)).toEqual(before);
    });

    test('leaves the files unchanged when the callback throws', async () => {
        const store = openStore(directory, 'tasks');
        await store.create(shape);
        await store
            .withWriteLock(() => {
                throw new Error('failed');
            })
            .catch(() => {});
        expect([
            await readText('tasks.schema.json'),
            await readText('tasks.json'),
        ]).toEqual([shapeText, '[]\n']);
    });

    test('rejects when the table has not been created', async () => {
        await expect(
            openStore(directory, 'tasks').withWriteLock(() => ({
                shape,
                rows: [],
                result: undefined,
            })),
        ).rejects.toMatchObject({ code: 'ENOENT', table: 'tasks' });
    });
});
