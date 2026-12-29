import { describe, expect, test } from 'vitest';
import { serializeRows, serializeShape } from './serialize.js';

describe('serializeRows', () => {
    test('pretty-prints rows sorted by id, with sorted keys', () => {
        expect(
            serializeRows([
                { id: 'b', title: 'Second', estimate: 2 },
                { title: 'First', estimate: 1, id: 'a' },
            ]).toString(),
        ).toBe(`[
  {
    "estimate": 1,
    "id": "a",
    "title": "First"
  },
  {
    "estimate": 2,
    "id": "b",
    "title": "Second"
  }
]
`);
    });

    test('sorts nested object keys and keeps array order', () => {
        const [row] = JSON.parse(
            serializeRows([
                { id: 'a', data: { z: [{ d: 1, c: 2 }, 'b', 'a'], y: 1 } },
            ]).toString(),
        );
        expect(JSON.stringify(row.data)).toBe(
            '{"y":1,"z":[{"c":2,"d":1},"b","a"]}',
        );
    });

    test('sorts ids by code point', () => {
        const rows = JSON.parse(
            serializeRows([{ id: '\u{1F600}' }, { id: '\u{FFFD}' }]).toString(),
        );
        expect(rows).toEqual([{ id: '\u{FFFD}' }, { id: '\u{1F600}' }]);
    });

    test('keeps a key named __proto__', () => {
        const row = JSON.parse('{"id":"a","__proto__":1}');
        expect(serializeRows([row]).toString()).toContain('"__proto__": 1');
    });

    test('leaves the given rows in their order', () => {
        const rows = [{ id: 'b' }, { id: 'a' }];
        serializeRows(rows);
        expect(rows).toEqual([{ id: 'b' }, { id: 'a' }]);
    });

    test('writes an empty table as an empty array', () => {
        expect(serializeRows([]).toString()).toBe('[]\n');
    });
});

describe('serializeShape', () => {
    test('writes keys in a fixed order', () => {
        expect(
            serializeShape({
                format: 1,
                columns: { id: { type: 'text', nullable: false } },
            }).toString(),
        ).toBe(`{
  "columns": {
    "id": {
      "nullable": false,
      "type": "text"
    }
  },
  "format": 1
}
`);
    });
});
