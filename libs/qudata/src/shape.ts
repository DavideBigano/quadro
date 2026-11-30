import { type Type, type } from 'arktype';
import {
    CorruptTableError,
    InvalidShapeError,
    UnserializableShapeError,
} from './errors.js';

/** Plain JSON value, as found in a `*.schema.json` file. */
export type Json =
    | string
    | number
    | boolean
    | null
    | Json[]
    | { [key: string]: Json };

type NodeSchema = Parameters<typeof type.schema>[0];

/**
 * Returns the JSON form of `shape`, guaranteed to rebuild into an equal type
 * in any process.
 * @throws {InvalidShapeError} when the shape doesn't describe a row object.
 * @throws {UnserializableShapeError} when the shape uses morphs, narrows or
 * values JSON can't hold (Date, bigint, undefined, ...), or doesn't
 * round-trip.
 */
export function serializeShape(shape: Type<object>): Json {
    if (!isRowShape(shape)) {
        throw new InvalidShapeError(
            'A shape must describe a row: a plain object',
        );
    }
    assertJsonRepresentable(shape);
    const json = JSON.parse(JSON.stringify(shape.json)) as Json;
    if (!type.schema(json as NodeSchema).equals(shape)) {
        throw new UnserializableShapeError(
            'Shape does not survive a JSON round-trip',
        );
    }
    return json;
}

/**
 * Rebuilds a shape from the JSON produced by `serializeShape`.
 * @throws {CorruptTableError} when `json` is not a valid row shape.
 */
export function deserializeShape(json: unknown): Type<object> {
    let shape: Type;
    try {
        shape = type.schema(json as NodeSchema) as Type;
    } catch (cause) {
        throw new CorruptTableError('Stored schema is not a valid shape', {
            cause,
        });
    }
    if (!isRowShape(shape)) {
        throw new CorruptTableError('Stored schema is not a row shape');
    }
    return shape as Type<object>;
}

/**
 * Tells whether `shape` describes a table row: every union branch is a plain
 * object (no prototype such as Array, Date, Map or a class).
 */
export function isRowShape(shape: Type): boolean {
    return shape.in.internal.branches.every(
        (branch) =>
            branch.hasKind('intersection') &&
            branch.basis?.hasKind('domain') === true &&
            branch.basis.domain === 'object',
    );
}

/** Tells whether two shapes accept exactly the same values. */
export function isSameShape(a: Type, b: Type): boolean {
    return a.equals(b);
}

/**
 * Throws unless every value the shape accepts can be written to JSON and
 * read back. arktype's JSON Schema export rejects exactly those constructs.
 */
function assertJsonRepresentable(shape: Type): void {
    try {
        shape.toJsonSchema();
    } catch (cause) {
        throw new UnserializableShapeError(
            'Shape uses morphs, narrows or values JSON cannot hold',
            { cause },
        );
    }
}
