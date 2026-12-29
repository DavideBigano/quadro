import { describe, expect, test } from 'vitest';
import type { Shape } from '../shape/shape.js';
import { applyWrite, runSelect } from './engine.js';
import type { SelectPlan, WritePlan } from './plan.js';

const shape: Shape = {
    format: 1,
    columns: {
        id: { nullable: false, type: 'text' },
        title: { nullable: false, type: 'text' },
    },
};

const selectAll: SelectPlan = {
    kind: 'select',
    columns: ['title', 'id'],
    orderBy: [],
};

describe('runSelect', () => {
    test('returns every row sorted by id', () => {
        expect(
            runSelect(
                shape,
                [
                    { id: 'b', title: 'B' },
                    { id: 'a', title: 'A' },
                ],
                selectAll,
            ),
        ).toEqual([
            { id: 'a', title: 'A' },
            { id: 'b', title: 'B' },
        ]);
    });

    test('returns keys in the order of the plan', () => {
        const [row] = runSelect(shape, [{ id: 'a', title: 'A' }], selectAll);
        expect(Object.keys(row ?? {})).toEqual(['title', 'id']);
    });

    test('returns new objects', () => {
        const row = { id: 'a', title: 'A' };
        expect(runSelect(shape, [row], selectAll)[0]).not.toBe(row);
    });

    test('leaves the given rows in their order', () => {
        const rows = [{ id: 'b' }, { id: 'a' }];
        runSelect(shape, rows, selectAll);
        expect(rows).toEqual([{ id: 'b' }, { id: 'a' }]);
    });

    test('gives the same result for a plan sent through JSON', () => {
        const rows = [{ id: 'a', title: 'A' }];
        expect(
            runSelect(shape, rows, JSON.parse(JSON.stringify(selectAll))),
        ).toEqual(runSelect(shape, rows, selectAll));
    });

    test.each<Partial<SelectPlan>>([
        { where: { kind: 'and', filters: [] } },
        { orderBy: [{ column: 'title', direction: 'asc' }] },
        { limit: 1 },
        { offset: 1 },
    ])('refuses what it does not support yet: %j', (unsupported) => {
        expect(() =>
            runSelect(shape, [], { ...selectAll, ...unsupported }),
        ).toThrow('not supported yet');
    });
});

describe('applyWrite', () => {
    const insert: WritePlan = {
        kind: 'insert',
        rows: [
            { id: 'c', title: 'C' },
            { id: 'b', title: 'B' },
        ],
    };

    test('insert returns the old rows, the new ones and their count', () => {
        expect(applyWrite(shape, [{ id: 'a', title: 'A' }], insert)).toEqual({
            rows: [
                { id: 'a', title: 'A' },
                { id: 'c', title: 'C' },
                { id: 'b', title: 'B' },
            ],
            changed: [
                { id: 'c', title: 'C' },
                { id: 'b', title: 'B' },
            ],
            count: 2,
        });
    });

    test('insert leaves the given rows unchanged', () => {
        const rows = [{ id: 'a', title: 'A' }];
        applyWrite(shape, rows, insert);
        expect(rows).toEqual([{ id: 'a', title: 'A' }]);
    });

    test('gives the same result for a plan sent through JSON', () => {
        expect(
            applyWrite(shape, [], JSON.parse(JSON.stringify(insert))),
        ).toEqual(applyWrite(shape, [], insert));
    });

    test.each<WritePlan>([
        { kind: 'update', set: { title: 'X' }, target: 'all' },
        { kind: 'delete', target: 'all' },
    ])('refuses what it does not support yet: $kind', (plan) => {
        expect(() => applyWrite(shape, [], plan)).toThrow('not supported yet');
    });
});
