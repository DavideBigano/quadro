import type { JsonValue } from '../shape/shape.js';

/** How a filter compares a cell with its value. */
export type Operator =
    | '='
    | '!='
    | '<'
    | '<='
    | '>'
    | '>='
    | 'in'
    | 'not in'
    | 'like'
    | 'not like'
    | 'is'
    | 'is not';

/** A condition on a row, as a tree of comparisons. */
export type Filter =
    | {
          kind: 'compare';
          column: string;
          operator: Operator;
          value: JsonValue;
      }
    | { kind: 'and' | 'or'; filters: Filter[] }
    | { kind: 'not'; filter: Filter };

/**
 * A read. `columns` lists the output keys in order, because a canonical shape
 * doesn't know the order in which its definition declares them.
 */
export interface SelectPlan {
    kind: 'select';
    columns: string[];
    where?: Filter;
    orderBy: { column: string; direction: 'asc' | 'desc' }[];
    limit?: number;
    offset?: number;
}

/** A write. Reaching every row takes an explicit `'all'`. */
export type WritePlan =
    | { kind: 'insert'; rows: object[] }
    | { kind: 'update'; set: object; target: Filter | 'all' }
    | { kind: 'delete'; target: Filter | 'all' };
