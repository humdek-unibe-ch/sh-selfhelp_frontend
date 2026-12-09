/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useEffect, useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import {
  ActionIcon,
  Badge,
  Box,
  Card,
  Checkbox,
  Group,
  LoadingOverlay,
  Switch,
  TextInput,
  Table,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import { EmptyState } from '../../../shared/common/EmptyState';
import { SortHeader, adminTableClasses as tableStyles, ariaSort } from '../../shared/admin-table';
import { IconEdit, IconTrash, IconDatabaseOff, IconSearch, IconRefresh, IconDownload, IconFileZip, IconHistory, IconEraser, IconFilterOff, IconFilter } from '@tabler/icons-react';
import { AdminDataHistoryModal } from '../modals/AdminDataHistoryModal';
import {
  useDataRows,
  useDeleteRecord,
  useDeleteTable,
  useEraseDataTable,
  useExportTable,
  useExcludeRecord,
  useIncludeRecord,
  useTableColumns,
} from '../../../../../hooks/useData';
import { useDataTableOptionLabelMaps } from '../../../../../hooks/useDataTableOptionLabelMaps';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import type { IDataExportTableParams } from '../../../../../types/responses/admin/data.types';
import { DataTableEditorModal } from '../modals/DataTableEditorModal';
import { ConfirmDeleteTableModal } from '../modals/ConfirmDeleteTableModal';
import { EraseTableModal } from '../modals/EraseTableModal';
import { ExportDataTableModal } from '../modals/ExportDataTableModal';
import { RecordExclusionModal } from '../modals/RecordExclusionModal';
import { DELETED_ROW_STYLE } from '../../shared/deleted-items';
import { dataTableCrudAllowsUpdate } from './data-table-access.utils';
import { describeApiError, isApiErrorCode } from '../../../../../utils/api-error-texts';
import {
  getDataCellDisplayValue,
  getDataCellStoredCode,
  isRuntimeOptionLabelKey,
} from './data-table-display.utils';
import { alignOptionLabelMapsToFieldKeys } from './data-table-option-labels.utils';
import { FormFileCell, getFormFilePaths, getRecordIdsWithFiles } from './FormFileCell';
import { API_CONFIG } from '../../../../../config/api.config';
import { formatContentRef } from '../../../../../utils/content-ref.utils';

interface ISingleDataTableProps {
  formId: number;
  tableName: string;
  displayName: string;
  locked?: boolean; // table label admin-locked (provenance `manual`, issue #56)
  selectedUserId: number; // -1 means all users
  showDeletedRows: boolean;
  selectedLanguageId: number;
  tableCrud?: number | string | null;
  canDeleteTables?: boolean;
}

function isRecordExcluded(row: Record<string, unknown>): boolean {
  const at = row._excluded_at;
  return typeof at === 'string' && at !== '';
}

function isTestRecord(row: Record<string, unknown>): boolean {
  return row._is_test === true || row._is_test === 1 || row._is_test === '1';
}

export default function SingleDataTable({
  formId,
  tableName,
  displayName,
  locked = false,
  selectedUserId,
  showDeletedRows,
  selectedLanguageId,
  tableCrud,
  canDeleteTables = false,
}: ISingleDataTableProps) {
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isDeleteRowOpen, setIsDeleteRowOpen] = useState<null | { id: number; label: string }>(null);
  const [historyRecord, setHistoryRecord] = useState<null | {
    id: number;
    version?: number;
    excludedAt?: string | null;
    excludedReason?: string | null;
    isTest?: boolean;
  }>(null);
  const [isDeleteTableOpen, setIsDeleteTableOpen] = useState(false);
  const [isEraseTableOpen, setIsEraseTableOpen] = useState(false);
  const [eraseError, setEraseError] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exclusionModal, setExclusionModal] = useState<null | { recordId: number; label: string; mode: 'exclude' | 'include' }>(null);
  const [includeTest, setIncludeTest] = useState(false);
  const [includeExcluded, setIncludeExcluded] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  // Meta columns (C19 content_ref) stay hidden until the admin asks for them.
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({ content_ref: false });

  useEffect(() => {
    setSorting([]);
    setGlobalFilter('');
    setColumnVisibility({ content_ref: false });
  }, [tableName, selectedUserId, showDeletedRows, selectedLanguageId, includeTest, includeExcluded]);
  const deleteRecord = useDeleteRecord();
  const deleteTable = useDeleteTable();
  const eraseTable = useEraseDataTable();
  const exportTable = useExportTable();
  const excludeRecord = useExcludeRecord(tableName);
  const includeRecord = useIncludeRecord(tableName);
  const canManageExclusion = dataTableCrudAllowsUpdate(tableCrud);

  const exportBaseParams = useMemo(
    (): Omit<IDataExportTableParams, 'format'> => ({
      user_id: selectedUserId !== -1 ? selectedUserId : undefined,
      language_id: selectedLanguageId,
      exclude_deleted: !showDeletedRows,
    }),
    [selectedUserId, selectedLanguageId, showDeletedRows],
  );

  const handleExport = async (params: IDataExportTableParams) => {
    await exportTable.mutateAsync({
      tableName,
      displayName,
      params,
    });
  };

  const { data, isLoading, isFetching, refetch } = useDataRows({
    table_name: tableName,
    user_id: selectedUserId !== -1 ? selectedUserId : undefined,
    exclude_deleted: !showDeletedRows,
    language_id: selectedLanguageId,
    include_test: includeTest || undefined,
    include_excluded: includeExcluded || undefined,
  });
  const { data: columnsResp } = useTableColumns(tableName);
  const { languages } = usePublicLanguages();
  const { data: fetchedOptionLabelMaps = {} } = useDataTableOptionLabelMaps(tableName, selectedLanguageId, languages);
  const optionLabelMaps = useMemo(
    () => alignOptionLabelMapsToFieldKeys(
      { ...fetchedOptionLabelMaps, ...data?.optionLabelMaps },
      columnsResp?.columns ?? [],
    ),
    [fetchedOptionLabelMaps, data?.optionLabelMaps, columnsResp?.columns],
  );

  // Map immutable field_key -> human display label (issue #56). Rows are keyed
  // by field_key; headers show the curated display_name when present.
  const labelByKey = useMemo(() => {
    const map: Record<string, string> = {};
    for (const col of columnsResp?.columns ?? []) {
      if (col.fieldKey) {
        map[col.fieldKey] = col.displayName && col.displayName !== '' ? col.displayName : col.fieldKey;
      }
    }
    return map;
  }, [columnsResp?.columns]);

  // Which columns hold uploaded files is the server's call (`isFile`); the cell's
  // value is never used to guess it, so a text answer that looks like a path stays text.
  const fileColumnKeys = useMemo(
    () => new Set((columnsResp?.columns ?? []).filter((col) => col.isFile && col.fieldKey).map((col) => col.fieldKey as string)),
    [columnsResp?.columns],
  );

  const rows = useMemo(() => data?.rows || [], [data?.rows]);
  const columns = useMemo<ColumnDef<Record<string, unknown>>[]>(() => {
    // Prefer the table's declared columns so the header row renders even with
    // zero rows; fall back to keys present on the rows for legacy/extra fields.
    const declaredKeys = (columnsResp?.columns ?? [])
      .map((col) => col.fieldKey)
      .filter((key): key is string => !!key);
    const rowKeys = Array.from(new Set(rows.flatMap(r => Object.keys(r))));
    const allKeys = Array.from(new Set([...declaredKeys, ...rowKeys]))
      .filter((key) => !isRuntimeOptionLabelKey(key));
    if (allKeys.length === 0) return [];
    const baseCols = allKeys.map((key): ColumnDef<Record<string, unknown>> => {
      if (key === 'content_ref') {
        return {
          id: 'content_ref',
          accessorFn: (row) => formatContentRef(row.content_ref),
          header: ({ column }) => <SortHeader label="Content version" column={column} />,
          cell: ({ row }) => (
            <Text size="sm" data-testid="content-ref-cell">
              {formatContentRef(row.original.content_ref)}
            </Text>
          ),
          enableSorting: true,
        };
      }
      return {
        // `id` + `accessorFn` (not `accessorKey`): a field_key may contain dots
        // and must be read as an opaque literal, never as a nested path.
        id: key,
        accessorFn: (row) => getDataCellDisplayValue(key, row, optionLabelMaps),
        header: ({ column }) => <SortHeader label={labelByKey[key] ?? key} column={column} />,
        cell: ({ row }) => {
          const filePaths = fileColumnKeys.has(key) ? getFormFilePaths(row.original[key]) : [];
          if (filePaths.length > 0) {
            return <FormFileCell recordId={Number(row.original.record_id)} fieldKey={key} paths={filePaths} />;
          }
          const display = getDataCellDisplayValue(key, row.original, optionLabelMaps);
          const storedCode = getDataCellStoredCode(key, row.original);
          if (display !== storedCode && storedCode !== '') {
            return (
              <Tooltip label={`Stored code: ${storedCode}`}>
                <Text size="sm">{display}</Text>
              </Tooltip>
            );
          }
          return <Text size="sm">{display}</Text>;
        },
        enableSorting: true,
      };
    });
    return [
      ...baseCols,
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const triggerTypeRaw = row.original.trigerType ?? row.original.triggerType ?? row.original.trigger_type ?? row.original.status;
          const isDeletedFlag = typeof row.original.deleted === 'boolean' ? row.original.deleted : undefined;
          const isDeleted = (typeof triggerTypeRaw === 'string' && triggerTypeRaw.toLowerCase() === 'deleted') || isDeletedFlag === true;
          const recordId = Number(row.original.record_id ?? 0);
          if (!recordId || isDeleted) return null;
          const version = Number(row.original.version ?? row.original._version ?? 0) || undefined;
          const excluded = isRecordExcluded(row.original);
          const excludedReason = typeof row.original._excluded_reason === 'string' ? row.original._excluded_reason : null;
          return (
            <Group gap={2} wrap="nowrap" justify="flex-end" className={tableStyles.actionsCell}>
              <Tooltip label="History" withArrow>
                <ActionIcon
                  variant="subtle"
                  size="sm"
                  aria-label="Record history"
                  onClick={() =>
                    setHistoryRecord({
                      id: recordId,
                      version,
                      excludedAt: excluded ? (row.original._excluded_at as string) : null,
                      excludedReason,
                      isTest: isTestRecord(row.original),
                    })
                  }
                >
                  <IconHistory size={16} />
                </ActionIcon>
              </Tooltip>
              {canManageExclusion && (
                <Tooltip label={excluded ? 'Include again' : 'Exclude from analysis'} withArrow>
                  <ActionIcon
                    variant="subtle"
                    size="sm"
                    color={excluded ? 'teal' : 'orange'}
                    aria-label={excluded ? 'Include again' : 'Exclude from analysis'}
                    onClick={() =>
                      setExclusionModal({
                        recordId,
                        label: `${displayName} #${recordId}`,
                        mode: excluded ? 'include' : 'exclude',
                      })
                    }
                  >
                    {excluded ? <IconFilter size={16} /> : <IconFilterOff size={16} />}
                  </ActionIcon>
                </Tooltip>
              )}
              <Tooltip label="Delete row" withArrow>
                <ActionIcon variant="subtle" color="red" size="sm" aria-label={`Delete row ${recordId}`} onClick={() => setIsDeleteRowOpen({ id: recordId, label: `${displayName} #${recordId}` })}>
                  <IconTrash size={16} />
                </ActionIcon>
              </Tooltip>
            </Group>
          );
        },
      },
    ];
  }, [rows, displayName, labelByKey, optionLabelMaps, columnsResp?.columns, fileColumnKeys, canManageExclusion]);

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table's useReactTable returns non-memoizable functions by design; React Compiler intentionally skips memoizing here
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    state: {
      sorting,
      globalFilter,
      columnVisibility,
    },
  });
  const hasContentRefColumn = columns.some((column) => column.id === 'content_ref');
  // Rows the admin currently sees (after search) that hold uploads.
  const shownRecordIdsWithFiles = getRecordIdsWithFiles(table.getFilteredRowModel().rows.map((row) => row.original), fileColumnKeys);

  return (
    <Card withBorder style={{ position: 'relative' }}>
      {/* Only block the card on the first load. Background refetches keep the
          previous rows (React Query `keepPreviousData`) and surface progress
          through the spinning refresh icon, so a refresh no longer looks like a
          full component reload. */}
      <LoadingOverlay visible={isLoading} />
      <Group justify="space-between" mb="sm">
        <Group>
          <Title order={4}>{displayName}</Title>
          {locked && (
            <Tooltip label="Label manually locked — the form display name no longer overwrites it">
              <Badge color="orange" variant="light" size="sm">Locked</Badge>
            </Tooltip>
          )}
          <Text c="dimmed">({tableName}) • {rows.length} records</Text>
        </Group>
        <Group gap="xs">
          <Tooltip label="Export table">
            <ActionIcon
              variant="subtle"
              loading={exportTable.isPending}
              aria-label="Export table"
              onClick={() => setExportModalOpen(true)}
            >
              <IconDownload size={16} />
            </ActionIcon>
          </Tooltip>
          {shownRecordIdsWithFiles.length > 0 && (
            <Tooltip label="Download all files (zip)">
              <ActionIcon
                variant="subtle"
                aria-label="Download all files zip"
                component="a"
                href={`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_FILES_ZIP.route(tableName, shownRecordIdsWithFiles)}`}
              >
                <IconFileZip size={16} />
              </ActionIcon>
            </Tooltip>
          )}
          {canDeleteTables && (
            <Tooltip label="Erase table content (permanent)">
              <ActionIcon
                aria-label="Erase table content"
                variant="subtle"
                color="red"
                onClick={() => {
                  setEraseError(null);
                  setIsEraseTableOpen(true);
                }}
              >
                <IconEraser size={16} />
              </ActionIcon>
            </Tooltip>
          )}
          <Tooltip label="Refresh table data">
            <ActionIcon aria-label="Refresh table data" variant="subtle" onClick={() => refetch()} loading={isFetching}>
              <IconRefresh size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Edit table">
            <ActionIcon aria-label="Edit table" variant="subtle" onClick={() => setIsEditorOpen(true)}>
              <IconEdit size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Delete this entire table">
            <ActionIcon aria-label="Delete this entire table" variant="subtle" color="red" onClick={() => setIsDeleteTableOpen(true)}>
              <IconDatabaseOff size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>

      <Group mb="sm" gap="md" align="center">
        <TextInput aria-label="Search table data"
          placeholder="Search table data..."
          leftSection={<IconSearch size={16} />}
          value={globalFilter}
          onChange={(event) => setGlobalFilter(event.currentTarget.value)}
          w={300}
          size="sm"
        />
        <Switch
          label="Include test participants"
          checked={includeTest}
          onChange={(event) => setIncludeTest(event.currentTarget.checked)}
        />
        <Switch
          label="Include excluded records"
          checked={includeExcluded}
          onChange={(event) => setIncludeExcluded(event.currentTarget.checked)}
        />
        {hasContentRefColumn && (
          <Checkbox
            label="Show content version"
            checked={columnVisibility.content_ref !== false}
            onChange={(event) => {
              // Read the value now: React clears currentTarget before the updater below runs.
              const showContentRef = event.currentTarget.checked;
              setColumnVisibility((previous) => ({ ...previous, content_ref: showContentRef }));
            }}
          />
        )}
      </Group>

      <div className={tableStyles.tableWrapper}>
        <Box className={tableStyles.tableScrollContainer}>
          <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
            <TableThead>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableTr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableTh key={header.id} aria-sort={ariaSort(header.column)} className={tableStyles.tableHeader}>
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableTh>
                  ))}
                </TableTr>
              ))}
            </TableThead>
            <TableTbody>
              {table.getRowModel().rows.map((row) => {
                const excluded = isRecordExcluded(row.original);
                const test = isTestRecord(row.original);
                const excludedReason =
                  typeof row.original._excluded_reason === 'string' ? row.original._excluded_reason : '';
                return (
                  <TableTr key={row.id} style={excluded ? DELETED_ROW_STYLE : undefined}>
                    {row.getVisibleCells().map((cell) => (
                      <TableTd key={cell.id} className={tableStyles.tableCell}>
                        {cell.column.id === 'actions' ? (
                          <Group gap={4} wrap="nowrap" justify="flex-end">
                            {test && (
                              <Badge size="xs" color="gray" variant="light">
                                Test
                              </Badge>
                            )}
                            {excluded && (
                              <Tooltip label={excludedReason || 'Excluded from analysis'}>
                                <Badge size="xs" color="orange" variant="light">
                                  Excluded
                                </Badge>
                              </Tooltip>
                            )}
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </Group>
                        ) : (
                          flexRender(cell.column.columnDef.cell, cell.getContext())
                        )}
                      </TableTd>
                    ))}
                  </TableTr>
                );
              })}
            </TableTbody>
          </Table>
        </Box>

        {/* Empty state — inside the shell, below the header row (matches the other admin lists). */}
        {!isLoading && rows.length === 0 && (
          <EmptyState
            title={globalFilter ? 'No matching records' : 'No records found'}
            description={globalFilter ? 'Try adjusting your search.' : 'This table has no records yet.'}
          />
        )}
      </div>

      <DataTableEditorModal open={isEditorOpen} onClose={() => setIsEditorOpen(false)} formId={formId} tableName={tableName} displayName={displayName} locked={locked} />

      {/* Confirm delete row modal */}
      <ModalWrapper
        opened={!!isDeleteRowOpen}
        onClose={() => setIsDeleteRowOpen(null)}
        title="Confirm delete row"
        onDelete={() => {
          if (!isDeleteRowOpen) return;
          deleteRecord.mutate({
            recordId: isDeleteRowOpen.id,
            tableName,
          }, {
            onSuccess: () => setIsDeleteRowOpen(null),
          });
        }}
        onCancel={() => setIsDeleteRowOpen(null)}
        deleteLabel="Delete row"
        deleteVariant="filled"
        isLoading={deleteRecord.isPending}
      >
        <Text>Are you sure you want to delete the selected row from <Text span fw={600}>{displayName}</Text>?</Text>
      </ModalWrapper>

      {/* Confirm delete entire table */}
      <ConfirmDeleteTableModal
        open={isDeleteTableOpen}
        onClose={() => setIsDeleteTableOpen(false)}
        displayName={displayName}
        loading={deleteTable.isPending}
        onConfirm={async () => {
          await deleteTable.mutateAsync({ tableName });
          setIsDeleteTableOpen(false);
        }}
      />

      <ExportDataTableModal
        opened={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        displayName={displayName}
        baseParams={exportBaseParams}
        loading={exportTable.isPending}
        onExport={handleExport}
      />

      <EraseTableModal
        opened={isEraseTableOpen}
        onClose={() => {
          setIsEraseTableOpen(false);
          setEraseError(null);
        }}
        displayName={displayName}
        loading={eraseTable.isPending}
        errorMessage={eraseError}
        onConfirm={async (confirmName) => {
          try {
            await eraseTable.mutateAsync({ tableId: formId, confirmName, displayName });
            setIsEraseTableOpen(false);
            setEraseError(null);
          } catch (error) {
            if (isApiErrorCode(error, 'confirm_name_mismatch', 400)) {
              setEraseError(describeApiError(error, 'The name did not match.'));
              return;
            }
            setIsEraseTableOpen(false);
          }
        }}
      />

      {exclusionModal && (
        <RecordExclusionModal
          opened
          onClose={() => setExclusionModal(null)}
          mode={exclusionModal.mode}
          recordLabel={exclusionModal.label}
          loading={excludeRecord.isPending || includeRecord.isPending}
          onConfirm={async (reason) => {
            if (exclusionModal.mode === 'exclude') {
              await excludeRecord.mutateAsync({ tableId: formId, recordId: exclusionModal.recordId, reason });
            } else {
              await includeRecord.mutateAsync({ tableId: formId, recordId: exclusionModal.recordId, reason: reason || undefined });
            }
            setExclusionModal(null);
          }}
        />
      )}

      {historyRecord && (
        <AdminDataHistoryModal
          opened={!!historyRecord}
          onClose={() => setHistoryRecord(null)}
          tableName={tableName}
          recordId={historyRecord.id}
          expectedVersion={historyRecord.version}
          tableId={formId}
          recordExcludedAt={historyRecord.excludedAt}
          recordExcludedReason={historyRecord.excludedReason}
          canManageExclusion={canManageExclusion}
        />
      )}
    </Card>
  );
}
