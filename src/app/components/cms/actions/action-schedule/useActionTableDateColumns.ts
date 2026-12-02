/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useQuery } from '@tanstack/react-query';
import { dateColumnPickerOptions, hasNoDateColumns } from './date-column-filter';
import { fetchActionTableColumns } from './action-table-columns.api';
import type { IDataTableColumn } from '../../../../../types/responses/admin/data.types';

const QUERY_ROOT = ['action-editor', 'table-date-columns'] as const;

export function useActionTableDateColumns(tableName: string | undefined, enabled = true) {
    return useQuery({
        queryKey: [...QUERY_ROOT, tableName ?? ''],
        queryFn: async () => {
            if (!tableName) {
                return { columns: [] as IDataTableColumn[], options: [], empty: true };
            }
            const data = await fetchActionTableColumns(tableName);
            const columns = data.columns ?? [];
            return {
                columns,
                options: dateColumnPickerOptions(columns),
                empty: hasNoDateColumns(columns),
            };
        },
        enabled: enabled && !!tableName,
        staleTime: 60_000,
    });
}