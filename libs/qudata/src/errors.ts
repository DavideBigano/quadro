/** Base class of every error quadro throws on purpose. */
export abstract class QuadroError extends Error {
    /** The class name. To read a class's own fields, use `instanceof`. */
    abstract override readonly name:
        | 'InvalidDefinitionError'
        | 'ShapeMismatchError'
        | 'CorruptTableError'
        | 'ValidationError'
        | 'DuplicateIdError'
        | 'InvalidQueryError'
        | 'LockTimeoutError'
        | 'NoResultError';

    /**
     * The specific failure. Later versions may add codes, so always handle
     * the ones you don't know.
     */
    abstract readonly code:
        | 'INVALID_DEFINITION'
        | 'SHAPE_MISMATCH'
        | 'CORRUPT_TABLE'
        | 'VALIDATION'
        | 'DUPLICATE_ID'
        | 'INVALID_QUERY'
        | 'LOCK_TIMEOUT'
        | 'NO_RESULT';
}

/** One mistake in a table definition; `column` is absent when it isn't about a column. */
export interface DefinitionProblem {
    column?: string;
    message: string;
}

/** A table definition has mistakes; `problems` lists all of them. */
export class InvalidDefinitionError extends QuadroError {
    override readonly name = 'InvalidDefinitionError';
    readonly code = 'INVALID_DEFINITION';
    readonly problems: DefinitionProblem[];

    constructor(fields: { problems: DefinitionProblem[] }) {
        super(
            `Invalid table definition: ${fields.problems.map(describeIssue).join('; ')}`,
        );
        this.problems = fields.problems;
    }
}

/**
 * One difference between a table's stored shape and its definition. `added`
 * columns are only in the definition, `missing` ones only in the stored shape.
 */
export interface ShapeDifference {
    column: string;
    kind:
        | 'added'
        | 'missing'
        | 'type-changed'
        | 'nullability-changed'
        | 'values-changed'
        | 'default-changed';
}

/**
 * A table on disk doesn't have the columns its definition declares.
 * `differences` is empty when the stored shape uses a newer format, which
 * this version can't compare.
 */
export class ShapeMismatchError extends QuadroError {
    override readonly name = 'ShapeMismatchError';
    readonly code = 'SHAPE_MISMATCH';
    readonly table: string;
    readonly differences: ShapeDifference[];
    readonly storedFormat: number;

    constructor(fields: {
        table: string;
        differences: ShapeDifference[];
        storedFormat: number;
    }) {
        const reason =
            fields.differences.length > 0
                ? fields.differences
                      .map(({ column, kind }) => `${column} (${kind})`)
                      .join(', ')
                : `its shape is stored in format ${fields.storedFormat}, which this version of quadro can't compare`;
        super(
            `Table ${fields.table} on disk doesn't match its definition: ${reason}`,
        );
        this.table = fields.table;
        this.differences = fields.differences;
        this.storedFormat = fields.storedFormat;
    }
}

/** What is wrong with one row; `id` is absent when it can't be read. */
export interface RowIssues {
    index: number;
    id?: string;
    issues: { column?: string; message: string }[];
}

/**
 * One of a table's files isn't valid. `rows` lists the invalid rows, and is
 * empty when the file can't be read as rows at all.
 */
export class CorruptTableError extends QuadroError {
    override readonly name = 'CorruptTableError';
    readonly code = 'CORRUPT_TABLE';
    readonly table: string;
    readonly file: string;
    readonly rows: RowIssues[];

    /** `reason` completes the message when the problem isn't in single rows. */
    constructor(
        fields: {
            table: string;
            file: string;
            rows: RowIssues[];
            reason?: string;
        },
        options?: ErrorOptions,
    ) {
        const details = [
            ...(fields.reason === undefined ? [] : [fields.reason]),
            ...fields.rows.map(describeRow),
        ];
        super(
            `Table ${fields.table} is corrupt (${fields.file}): ${details.join('; ')}`,
            options,
        );
        this.table = fields.table;
        this.file = fields.file;
        this.rows = fields.rows;
    }
}

/** Rows given to a write are invalid; `rows` lists all of them. */
export class ValidationError extends QuadroError {
    override readonly name = 'ValidationError';
    readonly code = 'VALIDATION';
    readonly table: string;
    readonly rows: RowIssues[];

    constructor(fields: { table: string; rows: RowIssues[] }) {
        super(
            `Invalid rows for table ${fields.table}: ${fields.rows.map(describeRow).join('; ')}`,
        );
        this.table = fields.table;
        this.rows = fields.rows;
    }
}

/** An insert repeats ids, or uses ids the table already has. */
export class DuplicateIdError extends QuadroError {
    override readonly name = 'DuplicateIdError';
    readonly code = 'DUPLICATE_ID';
    readonly table: string;
    readonly ids: string[];

    constructor(fields: { table: string; ids: string[] }) {
        super(
            `Duplicate ids in table ${fields.table}: ${fields.ids.join(', ')}`,
        );
        this.table = fields.table;
        this.ids = fields.ids;
    }
}

/** A query can't run as written. */
export class InvalidQueryError extends QuadroError {
    override readonly name = 'InvalidQueryError';
    readonly code = 'INVALID_QUERY';
    readonly reason: string;

    constructor(fields: { reason: string }) {
        super(`Invalid query: ${fields.reason}`);
        this.reason = fields.reason;
    }
}

/**
 * Another writer held a table's lock for too long. When that writer crashed,
 * delete `lockFile` by hand. `pid` and `ageMs` describe the holder, when known.
 */
export class LockTimeoutError extends QuadroError {
    override readonly name = 'LockTimeoutError';
    readonly code = 'LOCK_TIMEOUT';
    readonly table: string;
    readonly lockFile: string;
    readonly pid: number | undefined;
    readonly ageMs: number | undefined;

    constructor(fields: {
        table: string;
        lockFile: string;
        pid?: number;
        ageMs?: number;
    }) {
        const holder = [
            ...(fields.pid === undefined ? [] : [`process ${fields.pid}`]),
            ...(fields.ageMs === undefined ? [] : [`${fields.ageMs} ms old`]),
        ];
        super(
            `Table ${fields.table} is locked by another writer (${[fields.lockFile, ...holder].join(', ')}). If that writer crashed, delete the lock file`,
        );
        this.table = fields.table;
        this.lockFile = fields.lockFile;
        this.pid = fields.pid;
        this.ageMs = fields.ageMs;
    }
}

/** A query that must return a row found none. */
export class NoResultError extends QuadroError {
    override readonly name = 'NoResultError';
    readonly code = 'NO_RESULT';
    readonly table: string;

    constructor(fields: { table: string }) {
        super(`No matching row in table ${fields.table}`);
        this.table = fields.table;
    }
}

/** Describes an issue, starting with its column when it has one. */
function describeIssue(issue: { column?: string; message: string }): string {
    return issue.column === undefined
        ? issue.message
        : `${issue.column}: ${issue.message}`;
}

/** Describes a row's issues, naming the row by id when it has one. */
function describeRow(row: RowIssues): string {
    const name = row.id === undefined ? `row ${row.index}` : `row ${row.id}`;
    return `${name} (${row.issues.map(describeIssue).join(', ')})`;
}
