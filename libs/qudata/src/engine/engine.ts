import { compareCodePoints } from '../shape/code-points.js';
import type { Shape } from '../shape/shape.js';
import type { SelectPlan, WritePlan } from './plan.js';

/** Runs a read over a table's rows and returns new rows, sorted by id. */
export function runSelect(
    _shape: Shape,
    rows: readonly object[],
    plan: SelectPlan,
): object[] {
    if (
        plan.where !== undefined ||
        plan.orderBy.length > 0 ||
        plan.limit !== undefined ||
        plan.offset !== undefined
    ) {
        throw new Error('Filtering, ordering and paging are not supported yet');
    }
    return (rows as readonly Record<string, unknown>[])
        .toSorted((a, b) => compareCodePoints(a.id as string, b.id as string))
        .map((row) =>
            Object.fromEntries(
                plan.columns.map((column) => [column, row[column]]),
            ),
        );
}

/**
 * Applies a write to a table's rows and returns the table's new rows, the
 * inserted or patched ones, and how many rows the write reached.
 */
export function applyWrite(
    _shape: Shape,
    rows: readonly object[],
    plan: WritePlan,
): { rows: object[]; changed: object[]; count: number } {
    if (plan.kind !== 'insert') {
        throw new Error(`${plan.kind} is not supported yet`);
    }
    return {
        rows: [...rows, ...plan.rows],
        changed: plan.rows,
        count: plan.rows.length,
    };
}
