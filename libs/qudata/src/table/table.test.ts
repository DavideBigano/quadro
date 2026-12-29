import { describe, expect, expectTypeOf, test } from 'vitest';
import { defineTable, InvalidDefinitionError } from '../index.js';

/** Returns the problems reported for a definition, whatever its type. */
function getProblems(definition: unknown): unknown {
    try {
        defineTable(definition as Parameters<typeof defineTable>[0]);
    } catch (error) {
        return error instanceof InvalidDefinitionError && error.problems;
    }
    return undefined;
}

describe('defineTable', () => {
    test('reports every mistake at once', () => {
        expect(
            getProblems({
                name: 'Tasks!',
                location: 'data',
                columns: { title: 'text' },
            }),
        ).toEqual([
            { message: expect.stringContaining('"Tasks!"') },
            { message: expect.stringContaining('"data"') },
            { column: 'id', message: expect.any(String) },
        ]);
    });

    test.each(['', 'Tasks', 'my tasks', 'a.b', '../tasks', 'tasks\n'])(
        'refuses the name %j',
        (name) => {
            expect(
                getProblems({
                    name,
                    location: '/data',
                    columns: { id: 'text' },
                }),
            ).toHaveLength(1);
        },
    );

    test.each(['tasks', 'my-tasks_2'])('accepts the name %j', (name) => {
        expect(
            getProblems({ name, location: '/data', columns: { id: 'text' } }),
        ).toBeUndefined();
    });

    test('reports columns that are not an object', () => {
        expect(
            getProblems({ name: 'tasks', location: '/data', columns: null }),
        ).toEqual([{ column: 'id', message: expect.any(String) }]);
    });

    test('exposes the definition', () => {
        expect(
            defineTable({
                name: 'tasks',
                location: '/data',
                columns: { id: 'text', estimate: 'integer' },
            }),
        ).toMatchObject({
            name: 'tasks',
            location: '/data',
            columns: { id: 'text', estimate: 'integer' },
        });
    });

    test('ignores later changes to the given columns', () => {
        const columns: { id: 'text'; [column: string]: 'text' } = {
            id: 'text',
        };
        const tasks = defineTable({
            name: 'tasks',
            location: '/data',
            columns,
        });
        columns.title = 'text';
        expect(tasks.columns).toEqual({ id: 'text' });
    });

    test('refuses changes to the columns it exposes', () => {
        const { columns } = defineTable({
            name: 'tasks',
            location: '/data',
            columns: { id: 'text' },
        });
        expect(() => Object.assign(columns, { title: 'text' })).toThrow(
            TypeError,
        );
    });

    test('types rows from the columns', () => {
        const tasks = defineTable({
            name: 'tasks',
            location: '/data',
            columns: { id: 'text', title: 'text', estimate: 'integer' },
        });
        expectTypeOf(tasks.selectAll().execute).returns.resolves.toEqualTypeOf<
            { id: string; title: string; estimate: number }[]
        >();
    });

    test('types the rows an insert accepts', () => {
        const tasks = defineTable({
            name: 'tasks',
            location: '/data',
            columns: { id: 'text', title: 'text' },
        });
        // @ts-expect-error title is missing
        tasks.insert({ id: 'a' });
        // @ts-expect-error due is not a column
        tasks.insert({ id: 'a', title: 'A', due: 'today' });
        // @ts-expect-error title is text
        tasks.insert([{ id: 'a', title: 1 }]);
        expectTypeOf(tasks.insert).toBeFunction();
    });
});
