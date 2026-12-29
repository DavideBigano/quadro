import { describe, expect, expectTypeOf, test } from 'vitest';
import {
    CorruptTableError,
    DuplicateIdError,
    InvalidDefinitionError,
    InvalidQueryError,
    LockTimeoutError,
    NoResultError,
    QuadroError,
    type RowIssues,
    ShapeMismatchError,
    ValidationError,
} from './index.js';

const rows: RowIssues[] = [
    { index: 0, id: 'a', issues: [{ column: 'title', message: 'missing' }] },
    { index: 3, issues: [{ message: 'not an object' }] },
];

describe.each([
    {
        ErrorClass: InvalidDefinitionError,
        name: 'InvalidDefinitionError',
        code: 'INVALID_DEFINITION',
        fields: { problems: [{ column: 'id', message: 'missing' }] },
    },
    {
        ErrorClass: ShapeMismatchError,
        name: 'ShapeMismatchError',
        code: 'SHAPE_MISMATCH',
        fields: {
            table: 'tasks',
            differences: [{ column: 'due', kind: 'added' }],
            storedFormat: 1,
        },
    },
    {
        ErrorClass: CorruptTableError,
        name: 'CorruptTableError',
        code: 'CORRUPT_TABLE',
        fields: { table: 'tasks', file: '/data/tasks.json', rows },
    },
    {
        ErrorClass: ValidationError,
        name: 'ValidationError',
        code: 'VALIDATION',
        fields: { table: 'tasks', rows },
    },
    {
        ErrorClass: DuplicateIdError,
        name: 'DuplicateIdError',
        code: 'DUPLICATE_ID',
        fields: { table: 'tasks', ids: ['a', 'b'] },
    },
    {
        ErrorClass: InvalidQueryError,
        name: 'InvalidQueryError',
        code: 'INVALID_QUERY',
        fields: { reason: 'limit must be positive' },
    },
    {
        ErrorClass: LockTimeoutError,
        name: 'LockTimeoutError',
        code: 'LOCK_TIMEOUT',
        fields: {
            table: 'tasks',
            lockFile: '/data/tasks.json.lock',
            pid: 7,
            ageMs: 5000,
        },
    },
    {
        ErrorClass: NoResultError,
        name: 'NoResultError',
        code: 'NO_RESULT',
        fields: { table: 'tasks' },
    },
])('$name', ({ ErrorClass, name, code, fields }) => {
    const error = new (
        ErrorClass as unknown as new (
            fields: object,
        ) => QuadroError
    )(fields);

    test('is a QuadroError', () => {
        expect(error).toBeInstanceOf(QuadroError);
    });

    test('is an Error', () => {
        expect(error).toBeInstanceOf(Error);
    });

    test('has its name, code and fields', () => {
        expect(error).toMatchObject({ name, code, ...fields });
    });
});

describe('messages', () => {
    test('list every row with its issues', () => {
        expect(new ValidationError({ table: 'tasks', rows }).message).toBe(
            'Invalid rows for table tasks: row a (title: missing); row 3 (not an object)',
        );
    });

    test('explain a corrupt file that has no readable rows', () => {
        expect(
            new CorruptTableError({
                table: 'tasks',
                file: '/data/tasks.json',
                rows: [],
                reason: 'not a JSON array',
            }).message,
        ).toBe('Table tasks is corrupt (/data/tasks.json): not a JSON array');
    });

    test('name the stored format when shapes cannot be compared', () => {
        expect(
            new ShapeMismatchError({
                table: 'tasks',
                differences: [],
                storedFormat: 2,
            }).message,
        ).toContain('format 2');
    });
});

test('LockTimeoutError leaves an unknown holder out of its message', () => {
    expect(
        new LockTimeoutError({ table: 'tasks', lockFile: '/l' }).message,
    ).toContain('(/l)');
});

test('CorruptTableError keeps its cause', () => {
    const cause = new SyntaxError('bad JSON');
    const error = new CorruptTableError(
        { table: 'tasks', file: '/data/tasks.json', rows: [] },
        { cause },
    );
    expect(error.cause).toBe(cause);
});

test('instanceof gives access to a subclass fields', () => {
    const error: unknown = new DuplicateIdError({ table: 't', ids: ['a'] });
    if (error instanceof DuplicateIdError) {
        expectTypeOf(error.ids).toEqualTypeOf<string[]>();
    }
});

test('a subclass must use a name and code listed in QuadroError', () => {
    class UnlistedName extends QuadroError {
        // @ts-expect-error the name is not listed
        override readonly name = 'UnlistedName';
        readonly code = 'NO_RESULT';
    }
    class UnlistedCode extends QuadroError {
        override readonly name = 'NoResultError';
        // @ts-expect-error the code is not listed
        readonly code = 'UNLISTED';
    }
    // @ts-expect-error the name is missing
    class Unnamed extends QuadroError {
        readonly code = 'NO_RESULT';
    }
    expectTypeOf([UnlistedName, UnlistedCode, Unnamed]).toBeArray();
});
