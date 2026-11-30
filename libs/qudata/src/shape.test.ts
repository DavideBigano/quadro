import { type } from 'arktype';
import { describe, expect, test } from 'vitest';
import { CorruptTableError, UnserializableShapeError } from './errors.js';
import { deserializeShape, isSameShape, serializeShape } from './shape.js';

describe('serializeShape', () => {
    test.each([
        ['optional keys', type({ id: 'string', 'age?': 'number.integer' })],
        ['unions and literals', type({ s: "'a'|'b'", n: 'number|null' })],
        ['nested objects', type({ a: { b: 'string[]' } })],
        ['tuples', type({ t: ['string', 'number?'] })],
        ['ranges', type({ n: '0<=number<100', s: 'string>=3' })],
        ['string keywords', type({ e: 'string.email', d: 'string.date.iso' })],
        ['regex with flags', type({ r: /^x+$/i })],
        ['defaults', type({ n: 'number = 3' })],
        ['index signatures', type({ '[string]': 'number' })],
        ['undeclared key policy', type({ '+': 'reject', a: 'string' })],
    ])('%s round-trip to an equal shape', (_, shape) => {
        expect(deserializeShape(serializeShape(shape)).equals(shape)).toBe(
            true,
        );
    });

    test('output survives JSON.stringify unchanged', () => {
        const json = serializeShape(type({ id: 'string' }));
        expect(JSON.parse(JSON.stringify(json))).toEqual(json);
    });

    test.each([
        ['morphs', type({ n: 'string.numeric.parse' })],
        ['pipes', type({ n: 'string' }).pipe((x) => x)],
        ['narrows', type({ n: 'number' }).narrow((x) => x.n > 1)],
        ['Date', type({ d: 'Date' })],
        ['bigint', type({ b: 'bigint' })],
        ['undefined', type({ u: 'undefined' })],
    ])('rejects %s', (_, shape) => {
        expect(() => serializeShape(shape)).toThrow(UnserializableShapeError);
    });
});

describe('deserializeShape', () => {
    test('rejects JSON that is not a shape', () => {
        expect(() => deserializeShape({ nope: 1 })).toThrow(CorruptTableError);
    });

    test('rejects a non-object shape', () => {
        expect(() => deserializeShape('string')).toThrow(CorruptTableError);
    });
});

describe('isSameShape', () => {
    test('ignores key order', () => {
        expect(
            isSameShape(
                type({ a: 'string', b: 'number' }),
                type({ b: 'number', a: 'string' }),
            ),
        ).toBe(true);
    });

    test('detects a changed key type', () => {
        expect(isSameShape(type({ a: 'string' }), type({ a: 'number' }))).toBe(
            false,
        );
    });

    test('detects a key turned optional', () => {
        expect(
            isSameShape(type({ a: 'string' }), type({ 'a?': 'string' })),
        ).toBe(false);
    });
});
