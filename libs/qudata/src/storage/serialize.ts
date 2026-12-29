import { compareCodePoints } from '../shape/code-points.js';
import type { Shape } from '../shape/shape.js';

/** Returns the canonical bytes of a table file: rows sorted by id. */
export function serializeRows(rows: readonly object[]): Buffer {
    return serializeJson(
        rows.toSorted((a, b) =>
            compareCodePoints(
                (a as { id: string }).id,
                (b as { id: string }).id,
            ),
        ),
    );
}

/** Returns the canonical bytes of a shape file. */
export function serializeShape(shape: Shape): Buffer {
    return serializeJson(shape);
}

/**
 * Pretty-prints a JSON value with the keys of every object sorted, so equal
 * data always gives equal bytes. Arrays keep their order: it is data.
 */
function serializeJson(json: object): Buffer {
    const text = JSON.stringify(
        json,
        (_, value: unknown) =>
            typeof value === 'object' && value !== null && !Array.isArray(value)
                ? Object.fromEntries(
                      Object.entries(value).sort(([a], [b]) =>
                          compareCodePoints(a, b),
                      ),
                  )
                : value,
        2,
    );
    return Buffer.from(`${text}\n`);
}
