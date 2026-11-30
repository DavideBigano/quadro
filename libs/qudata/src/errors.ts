/** Base class of every error thrown by quadro; `code` is stable across versions. */
export abstract class QuadroError extends Error {
    abstract readonly code: string;
}

/**
 * A shape can't be stored: it isn't a plain object, or uses morphs, narrows
 * or values JSON can't hold.
 */
export class UnserializableShapeError extends QuadroError {
    override readonly name = 'UnserializableShapeError';
    readonly code = 'UNSERIALIZABLE_SHAPE';
}

/** A table's data or schema file is not what quadro wrote. */
export class CorruptTableError extends QuadroError {
    override readonly name = 'CorruptTableError';
    readonly code = 'CORRUPT_TABLE';
}
