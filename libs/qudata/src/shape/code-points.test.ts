import { describe, expect, test } from 'vitest';
import { compareCodePoints } from './code-points.js';

describe('compareCodePoints', () => {
    test('orders U+FFFD before U+1F600', () => {
        expect(compareCodePoints('\u{FFFD}', '\u{1F600}')).toBeLessThan(0);
    });

    test('orders two characters outside the basic plane', () => {
        expect(compareCodePoints('\u{1F600}', '\u{1F601}')).toBeLessThan(0);
    });

    test('orders uppercase before lowercase', () => {
        expect(compareCodePoints('B', 'a')).toBeLessThan(0);
    });

    test('orders a prefix before the longer string', () => {
        expect(compareCodePoints('ab', 'abc')).toBeLessThan(0);
    });

    test('returns 0 for equal strings', () => {
        expect(compareCodePoints('a\u{1F600}', 'a\u{1F600}')).toBe(0);
    });

    test('sorts unpaired surrogates the same way from any starting order', () => {
        const sorted = ['\u{E000}', '\u{D800}\u{E000}', '\u{10000}'];
        expect([...sorted].reverse().sort(compareCodePoints)).toEqual(sorted);
    });
});
