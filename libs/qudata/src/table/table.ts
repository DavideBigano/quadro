import { isAbsolute } from 'node:path';
import { applyWrite, runSelect } from '../engine/engine.js';
import type { SelectPlan, WritePlan } from '../engine/plan.js';
import { type DefinitionProblem, InvalidDefinitionError } from '../errors.js';
import type { Columns, Insertable, Row } from '../shape/row.js';
import { toCanonicalShape } from '../shape/shape.js';
import { openStore } from '../storage/store.js';

/** A read that runs when `execute` is called. */
export interface SelectQuery<Out> {
    /** Returns new row objects, sorted by id. */
    execute(): Promise<Out[]>;
}

/** An insert that runs when `execute` is called. */
export interface InsertQuery {
    /** Adds every row in a single write and returns how many were added. */
    execute(): Promise<{ inserted: number }>;
}

/** A typed handle on a table. Its files are created by the first query that runs. */
export interface Table<C extends Columns> {
    readonly name: string;
    readonly location: string;
    readonly columns: C;

    /** Starts a query that returns every column, with keys sorted by name. */
    selectAll(): SelectQuery<Row<C>>;

    /** Starts a query that adds one or more rows, copied when this is called. */
    insert(rows: Insertable<C> | readonly Insertable<C>[]): InsertQuery;
}

/**
 * Declares a table stored in the directory `location` (an absolute path) and
 * returns a typed handle on it. Touches no disk.
 * @throws {InvalidDefinitionError} listing every mistake in the definition.
 */
export function defineTable<const C extends Columns>(definition: {
    name: string;
    location: string;
    columns: C;
}): Table<C> {
    const { name, location } = definition;
    const columns = Object.freeze({ ...definition.columns });

    const problems: DefinitionProblem[] = [];
    if (typeof name !== 'string' || !/^[a-z0-9_-]+$/.test(name)) {
        problems.push({
            message: `the name must be made of lowercase letters, digits, - and _, not ${JSON.stringify(name)}`,
        });
    }
    if (typeof location !== 'string' || !isAbsolute(location)) {
        problems.push({
            message: `the location must be an absolute path, not ${JSON.stringify(location)}`,
        });
    }
    const canonical = toCanonicalShape(columns);
    if (!canonical.ok) {
        problems.push(...canonical.problems);
    }
    if (!canonical.ok || problems.length > 0) {
        throw new InvalidDefinitionError({ problems });
    }

    const { shape } = canonical;
    const store = openStore(location, name);

    return {
        name,
        location,
        columns,

        selectAll() {
            const plan: SelectPlan = {
                kind: 'select',
                columns: Object.keys(shape.columns),
                orderBy: [],
            };
            return {
                async execute() {
                    await store.create(shape);
                    const stored = await store.readRows();
                    const rows = stored ? parseRows(stored.bytes) : [];
                    return runSelect(shape, rows, plan) as Row<C>[];
                },
            };
        },

        insert(rows) {
            const list: readonly object[] = Array.isArray(rows) ? rows : [rows];
            const plan: WritePlan = {
                kind: 'insert',
                rows: list.map((row) => ({ ...row })),
            };
            return {
                async execute() {
                    await store.create(shape);
                    if (plan.rows.length === 0) {
                        return { inserted: 0 };
                    }
                    return store.withWriteLock((current) => {
                        const written = applyWrite(
                            shape,
                            parseRows(current.rows),
                            plan,
                        );
                        return {
                            shape,
                            rows: written.rows,
                            result: { inserted: written.count },
                        };
                    });
                },
            };
        },
    };
}

/** Parses the bytes of a table file, trusting its content. */
function parseRows(bytes: Buffer): object[] {
    return JSON.parse(bytes.toString());
}
