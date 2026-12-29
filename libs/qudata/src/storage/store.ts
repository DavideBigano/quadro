import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Shape } from '../shape/shape.js';
import { serializeRows, serializeShape } from './serialize.js';

/** The files of one table. */
export interface Store {
    /** Returns the stored shape's bytes, or undefined when it isn't on disk. */
    readShape(): Promise<{ bytes: Buffer } | undefined>;

    /** Returns the table file's bytes, or undefined when it isn't on disk. */
    readRows(): Promise<{ bytes: Buffer } | undefined>;

    /**
     * Writes whichever of the two files is missing, and the directory if
     * needed. When rows exist without a shape, `checkRows` receives them
     * first: if it throws, nothing is written.
     */
    create(shape: Shape, checkRows?: (rows: Buffer) => void): Promise<void>;

    /**
     * Reads both files, passes them to `fn` and writes back what it returns.
     * Files whose bytes don't change are left alone, and nothing is written
     * when `fn` throws. `fn` is synchronous so the lock is never held while
     * waiting on the caller.
     *
     * It doesn't lock yet: concurrent writes can overwrite each other.
     */
    withWriteLock<T>(
        fn: (current: { shape: Buffer; rows: Buffer }) => {
            shape: Shape;
            rows: readonly object[];
            result: T;
        },
    ): Promise<T>;
}

/** Returns the store of the table `name` in the directory `location`. */
export function openStore(location: string, name: string): Store {
    const shapeFile = join(location, `${name}.schema.json`);
    const rowsFile = join(location, `${name}.json`);

    return {
        async readShape() {
            const bytes = await findTableFile(name, shapeFile);
            return bytes && { bytes };
        },

        async readRows() {
            const bytes = await findTableFile(name, rowsFile);
            return bytes && { bytes };
        },

        async create(shape, checkRows) {
            const storedShape = await findTableFile(name, shapeFile);
            const storedRows = await findTableFile(name, rowsFile);
            if (storedShape && storedRows) {
                return;
            }
            if (storedRows) {
                checkRows?.(storedRows);
            }
            try {
                await mkdir(location, { recursive: true });
            } catch (error) {
                throw addTableToError(error, name, location);
            }
            if (!storedShape) {
                await writeTableFile(name, shapeFile, serializeShape(shape));
            }
            if (!storedRows) {
                await writeTableFile(name, rowsFile, serializeRows([]));
            }
        },

        async withWriteLock(fn) {
            const shapeBytes = await readTableFile(name, shapeFile);
            const rowsBytes = await readTableFile(name, rowsFile);
            const next = fn({ shape: shapeBytes, rows: rowsBytes });

            const nextShapeBytes = serializeShape(next.shape);
            const nextRowsBytes = serializeRows(next.rows);
            if (!nextShapeBytes.equals(shapeBytes)) {
                await writeTableFile(name, shapeFile, nextShapeBytes);
            }
            if (!nextRowsBytes.equals(rowsBytes)) {
                await writeTableFile(name, rowsFile, nextRowsBytes);
            }
            return next.result;
        },
    };
}

/** Reads a table's file, or returns undefined when it doesn't exist. */
async function findTableFile(
    table: string,
    file: string,
): Promise<Buffer | undefined> {
    try {
        return await readTableFile(table, file);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return undefined;
        }
        throw error;
    }
}

/** Reads a table's file. */
async function readTableFile(table: string, file: string): Promise<Buffer> {
    try {
        return await readFile(file);
    } catch (error) {
        throw addTableToError(error, table, file);
    }
}

/** Writes a table's file in place. */
async function writeTableFile(
    table: string,
    file: string,
    bytes: Buffer,
): Promise<void> {
    try {
        await writeFile(file, bytes);
    } catch (error) {
        throw addTableToError(error, table, file);
    }
}

/**
 * Adds the table and path to a file-system error and returns it. Node leaves
 * the path out of some errors, such as reading a directory.
 */
function addTableToError(error: unknown, table: string, path: string): unknown {
    if (error instanceof Error) {
        error.message += ` (table ${table}, path ${path})`;
        Object.assign(error, { table, path });
    }
    return error;
}
