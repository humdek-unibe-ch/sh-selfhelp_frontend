/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IDataTableColumn } from '../../../../../types/responses/admin/data.types';

/**
 * Columns the record-date schedule may reference. The API does not yet expose
 * value types on `GET .../columns`, so we offer `entry_date` plus non-file custom
 * columns; the server accepts only fields that hold a date at runtime.
 */
export function dateColumnPickerOptions(columns: IDataTableColumn[]): Array<{ value: string; label: string }> {
    const options: Array<{ value: string; label: string }> = [];
    for (const col of columns) {
        if (!col.fieldKey || col.isFile) continue;
        if (col.fieldKey === 'entry_date' || !col.standard) {
            const label = col.displayName || col.fieldKey;
            options.push({ value: col.fieldKey, label });
        }
    }
    return options;
}

export function hasNoDateColumns(columns: IDataTableColumn[]): boolean {
    return dateColumnPickerOptions(columns).length === 0;
}