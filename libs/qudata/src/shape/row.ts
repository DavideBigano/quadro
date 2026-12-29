import type { ColumnType } from './shape.js';

/** The columns a table declares: a type per column name, with a text `id`. */
export interface Columns {
    readonly id: 'text';
    readonly [column: string]: ColumnType;
}

interface CellTypes {
    text: string;
    integer: number;
    real: number;
}

/** A row as read from a table with these columns. */
export type Row<C extends Columns> = {
    -readonly [Column in keyof C]: CellTypes[C[Column]];
};

/** A row as accepted by an insert into a table with these columns. */
export type Insertable<C extends Columns> = Row<C>;
