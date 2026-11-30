import { type Type, type } from 'arktype';
import { CorruptTableError, UnserializableShapeError } from './errors.js';

/**
 * Plain JSON value. Here: arktype's internal node representation of a shape
 * (`Type#json`), as stored in a `*.schema.json` file. Not JSON Schema.
 */
export type Json =
    | string
    | number
    | boolean
    | null
    | Json[]
    | { [key: string]: Json };

type NodeSchema = Parameters<typeof type.schema>[0];

/**
 * Returns arktype's internal representation of `shape`, guaranteed to rebuild
 * into an equal type. The format is arktype's own and may change across arktype majors.
 * @throws {UnserializableShapeError} when the shape isn't a plain object, uses morphs,
 * narrows or values JSON can't hold (Date, bigint, undefined, ...), or loses information
 * when the ArkType IR is serialized and deserialized.
 */
export function serializeShape(shape: Type<object>): Json {
    if (!isPlainObjectShape(shape)) {
        throw new UnserializableShapeError('A shape must be a plain object');
    }
    try {
        shape.toJsonSchema();
    } catch (cause) {
        throw new UnserializableShapeError(
            'Shape cannot be converted to a JSON schema',
            { cause },
        );
    }
    // checks that serializating and parsing the shape's arktype internal representation returns the same shape
    const json = JSON.parse(JSON.stringify(shape.json)) as Json;
    if (!type.schema(json as NodeSchema).equals(shape)) {
        throw new UnserializableShapeError(
            'Provided shape loses information when serialized.',
        );
    }
    return json;
}

/**
 * Rebuilds a shape from arktype's internal representation, as produced by
 * `serializeShape`, via `type.schema`.
 * @throws {CorruptTableError} when `json` is not a valid plain-object shape.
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
    if (!isPlainObjectShape(shape)) {
        throw new CorruptTableError('Stored schema is not a plain object');
    }
    return shape as Type<object>;
}

/**
 * Tells whether every union branch of `shape` is a plain object (no prototype
 * such as Array, Date, Map or a class).
 */
export function isPlainObjectShape(shape: Type): boolean {
    return shape.in.internal.branches.every(
        (branch) =>
            branch.hasKind('intersection') &&
            branch.basis?.hasKind('domain') === true &&
            branch.basis.domain === 'object',
    );
}
