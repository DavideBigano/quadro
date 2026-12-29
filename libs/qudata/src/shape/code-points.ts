/**
 * Compares two strings by code point, for use with `sort`. JavaScript's `<`
 * compares UTF-16 units instead, which puts characters outside the basic
 * plane (such as emoji) before U+E000 to U+FFFF.
 */
export function compareCodePoints(a: string, b: string): number {
    const length = Math.min(a.length, b.length);
    for (let i = 0; i < length; i++) {
        const unitA = a.charCodeAt(i);
        const unitB = b.charCodeAt(i);
        if (unitA !== unitB) {
            return getCodePointRank(unitA) - getCodePointRank(unitB);
        }
    }
    return a.length - b.length;
}

/**
 * Returns a UTF-16 unit's rank in code point order: surrogates (0xD800 to
 * 0xDFFF) encode the highest code points, so they move above 0xE000 to 0xFFFF.
 * Ranking single units keeps the order total even with unpaired surrogates.
 */
function getCodePointRank(unit: number): number {
    if (unit < 0xd800) {
        return unit;
    }
    return unit < 0xe000 ? unit + 0x2000 : unit - 0x800;
}
