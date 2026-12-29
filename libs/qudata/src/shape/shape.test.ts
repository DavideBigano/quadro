import { describe, expect, test } from 'vitest';
import { toCanonicalShape } from './shape.js';

describe('toCanonicalShape', () => {
    test('gives the canonical shape of a definition', () => {
        expect(
            toCanonicalShape({ id: 'text', title: 'text', estimate: 'real' }),
        ).toEqual({
            ok: true,
            shape: {
                format: 1,
                columns: {
                    estimate: { nullable: false, type: 'real' },
                    id: { nullable: false, type: 'text' },
                    title: { nullable: false, type: 'text' },
                },
            },
        });
    });

    test('gives identical shapes for the same columns in any order', () => {
        const shape = toCanonicalShape({ id: 'text', a: 'real', b: 'integer' });
        const reordered = toCanonicalShape({
            b: 'integer',
            a: 'real',
            id: 'text',
        });
        expect(JSON.stringify(reordered)).toBe(JSON.stringify(shape));
    });

    test('keeps a column named __proto__', () => {
        const result = toCanonicalShape({ id: 'text', ['__proto__']: 'real' });
        expect(result.ok && Object.keys(result.shape.columns)).toEqual([
            '__proto__',
            'id',
        ]);
    });

    test('reports a missing id together with every unknown type', () => {
        expect(toCanonicalShape({ title: 'string', due: 'day' })).toEqual({
            ok: false,
            problems: [
                { column: 'id', message: expect.any(String) },
                { column: 'title', message: expect.any(String) },
                { column: 'due', message: expect.any(String) },
            ],
        });
    });

    test('reports a non-text id together with an unknown type', () => {
        expect(toCanonicalShape({ id: 'integer', due: 'day' })).toEqual({
            ok: false,
            problems: [
                { column: 'id', message: expect.any(String) },
                { column: 'due', message: expect.any(String) },
            ],
        });
    });

    test('reports a type name inherited from Object.prototype', () => {
        expect(toCanonicalShape({ id: 'text', a: 'constructor' }).ok).toBe(
            false,
        );
    });
});
