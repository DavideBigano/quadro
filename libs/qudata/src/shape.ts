import { type Type, type } from 'arktype';
import { CorruptTableError, UnserializableShapeError } from './errors.js';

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
 * @throws {UnserializableShapeError} when the shape uses morphs, narrows or
 * values JSON can't hold (Date, bigint, undefined, ...), or doesn't
 * round-trip.
 */
export function serializeShape(shape: Type<object>): Json {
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
 * @throws {CorruptTableError} when `json` is not a valid object shape.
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
    if (!shape.extends(type.object)) {
        throw new CorruptTableError('Stored schema is not an object shape');
    }
    return shape as Type<object>;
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
