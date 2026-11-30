/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { LANGUAGE_INDEPENDENT_ID } from '@selfhelp/shared';
import { AdminDataApi } from '../api/admin/data.api';
import { AdminRestoreApi } from '../api/admin/restore.api';
import { REACT_QUERY_CONFIG, refetchOnMountWhenInvalidated } from '../config/react-query.config';
import type {
  IDataTablesListResponse,
  IDataRowsResponse,
  IDataRowsParams,
  IDataTableColumnsResponse,
  IDataTableColumnsParams,
  IDataTablesListParams,
  IDeleteColumnsRequest,
  IDeleteColumnsResponse,
  IUpdateColumnDisplayNameRequest,
  IUpdateColumnDisplayNameResponse,
  IUpdateTableDisplayNameRequest,
  IUpdateTableDisplayNameResponse,
  IDeleteRecordResponse,
  IDeleteTableResponse,
  IDataExportTableParams,
  IBulkDataExportRequest,
  IEraseDataTableResponse,
} from '../types/responses/admin/data.types';
import { downloadBlobFile, generateExportFilename } from '../utils/export-import.utils';
import { describeApiError } from '../utils/api-error-texts';
import { deletedFilterFor } from '../utils/deleted.utils';
import { useRestoreMutation } from './mutations/useRestoreMutation';

// The root and the rows prefix are registry keys: the erasure of a user's data (a
// users mutation) refreshes the rows of every table too.
export const DATA_QUERY_KEYS = {
  all: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_DATA_ALL,
  tables: (showDeleted: boolean = false) =>
    [...DATA_QUERY_KEYS.all, 'tables', { deleted: deletedFilterFor(showDeleted) ?? 'live' }] as const,
  rows: (params: IDataRowsParams) => [
    ...REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_DATA_ROWS_ALL,
    {
      tableName: params.table_name,
      userId: params.user_id ?? -1,
      excludeDeleted: params.exclude_deleted ?? true,
      languageId: params.language_id ?? LANGUAGE_INDEPENDENT_ID,
      includeTest: params.include_test ?? false,
      includeExcluded: params.include_excluded ?? false,
    },
  ] as const,
  columns: (tableName: string, showDeletedColumns: boolean = false) =>
    [...DATA_QUERY_KEYS.all, 'columns', tableName, { deleted: deletedFilterFor(showDeletedColumns) ?? 'live' }] as const,
  columnNames: (tableName: string) => [...DATA_QUERY_KEYS.all, 'column-names', tableName] as const,
};

export function useDataTables(showDeletedTables: boolean = false) {
  return useQuery<IDataTablesListResponse>({
    queryKey: DATA_QUERY_KEYS.tables(showDeletedTables),
    queryFn: () => AdminDataApi.listDataTables({ deleted: deletedFilterFor(showDeletedTables) } satisfies IDataTablesListParams),
    staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime, // Use normal caching instead of real-time
    gcTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.gcTime,
    refetchOnMount: false, // Use cached data first
    placeholderData: keepPreviousData, // Keep previous data for smooth transitions
  });
}

export function useDataRows(params: IDataRowsParams) {
  const { table_name, user_id, exclude_deleted, language_id, include_test, include_excluded } = params;
  return useQuery<IDataRowsResponse>({
    queryKey: DATA_QUERY_KEYS.rows(params),
    queryFn: () => AdminDataApi.getDataRows({ table_name, user_id, exclude_deleted, language_id, include_test, include_excluded }),
    enabled: !!table_name,
    staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME.staleTime,
    gcTime: REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME.gcTime,
    // Erasing a user (Users page) empties rows here: refetch at the next mount
    // when that invalidated them while this table was not on screen.
    refetchOnMount: refetchOnMountWhenInvalidated,
    placeholderData: keepPreviousData,
  });
}

export function useTableColumns(tableName?: string, showDeletedColumns: boolean = false) {
  return useQuery<IDataTableColumnsResponse>({
    queryKey: tableName ? DATA_QUERY_KEYS.columns(tableName, showDeletedColumns) : ['noop'],
    queryFn: () =>
      AdminDataApi.getTableColumns(tableName as string, {
        deleted: deletedFilterFor(showDeletedColumns),
      } satisfies IDataTableColumnsParams),
    enabled: !!tableName,
    staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME.staleTime,
    gcTime: REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME.gcTime,
  });
}

// Returns just the string[] of column names using select to avoid per-render mapping
export function useDeleteColumns() {
  const queryClient = useQueryClient();
  return useMutation<{ tableName: string; result: IDeleteColumnsResponse }, unknown, { tableName: string; body: IDeleteColumnsRequest }>(
    {
      mutationFn: async ({ tableName, body }) => ({ tableName, result: await AdminDataApi.deleteColumns(tableName, body) }),
      onSuccess: ({ tableName }) => {
        void queryClient.invalidateQueries({
          predicate: (q) => Array.isArray(q.queryKey) && q.queryKey[0] === 'admin' && q.queryKey[1] === 'data' && q.queryKey[2] === 'columns' && q.queryKey[3] === tableName,
        });
        // Also refresh any rows for this table (all users, both deleted/non-deleted)
        void queryClient.invalidateQueries({
          predicate: (q) => {
            const key = q.queryKey;
            if (!Array.isArray(key) || key.length < 4) return false;
            if (key[0] !== 'admin' || key[1] !== 'data' || key[2] !== 'rows') return false;
            const params = key[3] as { tableName?: string };
            return params?.tableName === tableName;
          },
        });
      },
    }
  );
}

export function useUpdateColumnDisplayName() {
  const queryClient = useQueryClient();
  return useMutation<
    { tableName: string; result: IUpdateColumnDisplayNameResponse },
    unknown,
    { tableName: string; body: IUpdateColumnDisplayNameRequest }
  >({
    mutationFn: async ({ tableName, body }) => ({
      tableName,
      result: await AdminDataApi.updateColumnDisplayName(tableName, body),
    }),
    onSuccess: ({ tableName }) => {
      // Labels change column metadata + interpolation variables; refresh the
      // column lists. Rows are keyed by field_key (unchanged) so they stay valid.
      void queryClient.invalidateQueries({
        predicate: (q) => Array.isArray(q.queryKey) && q.queryKey[0] === 'admin' && q.queryKey[1] === 'data' && q.queryKey[2] === 'columns' && q.queryKey[3] === tableName,
      });
      void queryClient.invalidateQueries({ queryKey: DATA_QUERY_KEYS.columnNames(tableName) });
    },
  });
}

export function useUpdateTableDisplayName() {
  const queryClient = useQueryClient();
  return useMutation<
    { tableName: string; result: IUpdateTableDisplayNameResponse },
    unknown,
    { tableName: string; body: IUpdateTableDisplayNameRequest }
  >({
    mutationFn: async ({ tableName, body }) => ({
      tableName,
      result: await AdminDataApi.updateTableDisplayName(tableName, body),
    }),
    onSuccess: () => {
      // The label + lock live on the tables list; refresh it so the Data
      // browser and the CMS section inspector reflect the new name/lock.
      void queryClient.invalidateQueries({ queryKey: DATA_QUERY_KEYS.tables() });
      void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SECTION_DETAILS_ALL });
    },
  });
}

export function useDeleteRecord() {
  const queryClient = useQueryClient();
  return useMutation<IDeleteRecordResponse, unknown, { recordId: number; tableName: string; ownEntriesOnly?: boolean }>(
    {
      mutationFn: ({ recordId, tableName, ownEntriesOnly }) => AdminDataApi.deleteRecord(recordId, tableName, { own_entries_only: ownEntriesOnly }),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: DATA_QUERY_KEYS.all });
      },
    }
  );
}

export function useDeleteTable() {
  const queryClient = useQueryClient();
  return useMutation<IDeleteTableResponse, unknown, { tableName: string }>(
    {
      mutationFn: ({ tableName }) => AdminDataApi.deleteTable(tableName),
      onSuccess: (_, variables) => {
        void queryClient.invalidateQueries({ queryKey: DATA_QUERY_KEYS.tables() });
        // The section details carry the data-table picker, read per request (F56).
        void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SECTION_DETAILS_ALL });
        // Invalidate any rows queries for this table
        void queryClient.invalidateQueries({
          predicate: (q) => {
            const key = q.queryKey;
            if (!Array.isArray(key) || key.length < 4) return false;
            if (key[0] !== 'admin' || key[1] !== 'data' || key[2] !== 'rows') return false;
            const params = key[3] as { tableName?: string };
            return params?.tableName === variables.tableName;
          },
        });
      },
    }
  );
}

export function useExportTable() {
  return useMutation<Blob, unknown, { tableName: string; displayName?: string; params: IDataExportTableParams }>(
    {
      mutationFn: ({ tableName, params }) => AdminDataApi.exportTable(tableName, params),
      onSuccess: (blob, { tableName, displayName, params }) => {
        const filename = generateExportFilename(displayName || tableName, params.format);
        downloadBlobFile(blob, filename);
        notifications.show({ title: 'Export Successful', message: `"${filename}" downloaded`, color: 'green' });
      },
      onError: () => {
        notifications.show({ title: 'Export Failed', message: 'Could not export the data table', color: 'red' });
      },
    }
  );
}

export function useExportTablesZip() {
  return useMutation<Blob, unknown, IBulkDataExportRequest>(
    {
      mutationFn: (body) => AdminDataApi.exportTablesZip(body),
      onSuccess: (blob) => {
        const filename = generateExportFilename('data_tables', 'zip');
        downloadBlobFile(blob, filename);
        notifications.show({ title: 'Export Successful', message: `"${filename}" downloaded`, color: 'green' });
      },
      onError: () => {
        notifications.show({ title: 'Export Failed', message: 'Could not export the selected data tables', color: 'red' });
      },
    }
  );
}

export function useRestoreDataTable() {
  return useRestoreMutation<{ tableId: number; label?: string }>({
    kindLabel: 'Data table',
    restore: ({ tableId }) => AdminRestoreApi.dataTable(tableId),
    invalidate: [DATA_QUERY_KEYS.all],
    itemLabel: ({ label }) => label,
  });
}

export function useRestoreDataColumn(_tableName: string) {
  return useRestoreMutation<{ tableId: number; columnId: number; label?: string }>({
    kindLabel: 'Data column',
    restore: ({ tableId, columnId }) => AdminRestoreApi.dataColumn(tableId, columnId),
    invalidate: [DATA_QUERY_KEYS.all],
    itemLabel: ({ label }) => label,
  });
}

export function useEraseDataTable() {
  const queryClient = useQueryClient();
  return useMutation<IEraseDataTableResponse, unknown, { tableId: number; confirmName: string; displayName: string }>({
    mutationFn: ({ tableId, confirmName }) => AdminDataApi.eraseTable(tableId, { confirm_name: confirmName }),
    onSuccess: (data, variables) => {
      void queryClient.invalidateQueries({ queryKey: DATA_QUERY_KEYS.all });
      notifications.show({
        title: 'Table content erased',
        message: `Erased ${data.records} records, ${data.history_revisions} history entries, ${data.jobs} jobs, ${data.files} files from "${variables.displayName}".`,
        color: 'green',
      });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Could not erase table',
        message: describeApiError(error, 'The table content could not be erased.'),
        color: 'red',
      });
    },
  });
}

export function useExcludeRecord(_tableName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tableId, recordId, reason }: { tableId: number; recordId: number; reason: string }) =>
      AdminDataApi.excludeRecord(tableId, recordId, { reason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DATA_QUERY_KEYS.all });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Could not exclude record',
        message: describeApiError(error, 'The record could not be excluded.'),
        color: 'red',
      });
    },
  });
}

export function useIncludeRecord(_tableName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tableId, recordId, reason }: { tableId: number; recordId: number; reason?: string }) =>
      AdminDataApi.includeRecord(tableId, recordId, reason ? { reason } : undefined),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DATA_QUERY_KEYS.all });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Could not include record',
        message: describeApiError(error, 'The record could not be included again.'),
        color: 'red',
      });
    },
  });
}


