/** Base class of every error thrown by quadro; `code` is stable across versions. */
export abstract class QuadroError extends Error {
    abstract readonly code: string;
}

/** A shape can't be stored as JSON (morphs, narrows, non-JSON values, ...). */
export class UnserializableShapeError extends QuadroError {
    override readonly name = 'UnserializableShapeError';
    readonly code = 'UNSERIALIZABLE_SHAPE';
}

/** A shape doesn't describe a row: every branch must be a plain object. */
export class InvalidShapeError extends QuadroError {
    override readonly name = 'InvalidShapeError';
    readonly code = 'INVALID_SHAPE';
}

/** A table's data or schema file is not what quadro wrote. */
export class CorruptTableError extends QuadroError {
    override readonly name = 'CorruptTableError';
    readonly code = 'CORRUPT_TABLE';
}
