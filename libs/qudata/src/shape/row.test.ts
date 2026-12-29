import { expectTypeOf, test } from 'vitest';
import type { Insertable, Row } from './row.js';

type TaskColumns = {
    readonly id: 'text';
    readonly title: 'text';
    readonly estimate: 'integer';
    readonly cost: 'real';
};

test('Row types every column', () => {
    expectTypeOf<Row<TaskColumns>>().toEqualTypeOf<{
        id: string;
        title: string;
        estimate: number;
        cost: number;
    }>();
});

test('Insertable requires every column', () => {
    expectTypeOf<Insertable<TaskColumns>>().toEqualTypeOf<{
        id: string;
        title: string;
        estimate: number;
        cost: number;
    }>();
});
