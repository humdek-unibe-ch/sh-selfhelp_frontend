/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { RowData } from '@tanstack/react-table';

declare module '@tanstack/react-table' {
    // The type parameters must match the library's declaration to merge.
    // eslint-disable-next-line unused-imports/no-unused-vars
    interface ColumnMeta<TData extends RowData, TValue> {
        /** Name in the Columns menu; a column without one cannot be hidden (selection, expand, actions). */
        label?: string;
        /** The column that says which row this is: it stays at the left edge when the table scrolls sideways. */
        pinned?: boolean;
        /** Fixed width in px, so placeholder rows, real rows and every page share the same columns. One column per
         *  table has none: it takes the rest of the width. */
        width?: number;
    }
}

export {};
