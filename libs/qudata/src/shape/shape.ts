import { compareCodePoints } from './code-points.js';

const COLUMN_TYPES = ['text', 'integer', 'real'] as const;

/** A column type quadro can store. */
export type ColumnType = (typeof COLUMN_TYPES)[number];

/** Any value JSON can hold. */
export type JsonValue =
    | string
    | number
    | boolean
    | null
    | JsonValue[]
    | { [key: string]: JsonValue };

/** A column's default as stored: a literal, or a value generated on insert. */
export type ShapeDefault =
    | { kind: 'value'; value: JsonValue }
    | { kind: 'builtin'; name: 'now' | 'today' | 'uuid' };

/** One column of a canonical shape. Keys that don't apply are absent. */
export interface ShapeColumn {
    default?: ShapeDefault;
    nullable: boolean;
    type: ColumnType;
    values?: string[];
}

/**
 * The canonical description of a table's columns, as stored in its
 * `.schema.json`: equal definitions always give equal shapes.
 */
export interface Shape {
    columns: Record<string, ShapeColumn>;
    format: 1;
}

/** One mistake in a table definition; `column` is absent when it isn't about a column. */
export interface DefinitionProblem {
    column?: string;
    message: string;
}

/**
 * Turns the columns of a definition into their canonical shape, with columns
 * sorted by name, or lists every problem that prevents it.
 */
export function toCanonicalShape(
    columns: Readonly<Record<string, unknown>>,
): { ok: true; shape: Shape } | { ok: false; problems: DefinitionProblem[] } {
    const problems: DefinitionProblem[] = [];
    const shapeColumns: [string, ShapeColumn][] = [];

    if (!Object.hasOwn(columns, 'id')) {
        problems.push({ column: 'id', message: 'the id column is missing' });
    }
    for (const [column, type] of Object.entries(columns)) {
        if (!isColumnType(type)) {
            problems.push({
                column,
                message: `unknown column type ${JSON.stringify(type)}, expected one of: ${COLUMN_TYPES.join(', ')}`,
            });
        } else if (column === 'id' && type !== 'text') {
            problems.push({
                column,
                message: `the id column must be text, not ${type}`,
            });
        } else {
            shapeColumns.push([column, { nullable: false, type }]);
        }
    }

    if (problems.length > 0) {
        return { ok: false, problems };
    }
    shapeColumns.sort(([a], [b]) => compareCodePoints(a, b));
    return {
        ok: true,
        shape: { columns: Object.fromEntries(shapeColumns), format: 1 },
    };
}

/** Tells whether `value` is the name of a column type. */
function isColumnType(value: unknown): value is ColumnType {
    return COLUMN_TYPES.some((type) => type === value);
}
