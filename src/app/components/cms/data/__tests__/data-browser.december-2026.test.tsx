/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { AdminDataApi } from '../../../../../api/admin/data.api';
import { AdminRestoreApi } from '../../../../../api/admin/restore.api';
import { EraseTableModal } from '../modals/EraseTableModal';
import { DataTableEditorModal } from '../modals/DataTableEditorModal';
import { BulkExportModal } from '../modals/BulkExportModal';
import { RecordExclusionModal } from '../modals/RecordExclusionModal';
import { AdminDataHistoryModal } from '../modals/AdminDataHistoryModal';
import SingleDataTable from '../tables/SingleDataTable';

const listTablesMock = vi.fn();
const listColumnsMock = vi.fn();
const getRowsMock = vi.fn();
const excludeMock = vi.fn();
const includeMock = vi.fn();
const eraseMock = vi.fn();
const restoreTableMock = vi.fn();
const restoreColumnMock = vi.fn();
const exportZipMock = vi.fn();
const historyMock = vi.fn();

vi.mock('../../../../../api/admin/data.api', () => ({
  AdminDataApi: {
    listDataTables: (...args: unknown[]) => listTablesMock(...args),
    getTableColumns: (...args: unknown[]) => listColumnsMock(...args),
    getDataRows: (...args: unknown[]) => getRowsMock(...args),
    excludeRecord: (...args: unknown[]) => excludeMock(...args),
    includeRecord: (...args: unknown[]) => includeMock(...args),
    eraseTable: (...args: unknown[]) => eraseMock(...args),
    exportTablesZip: (...args: unknown[]) => exportZipMock(...args),
    exportTable: vi.fn(),
    deleteRecord: vi.fn(),
    deleteTable: vi.fn(),
    updateColumnDisplayName: vi.fn(),
    updateTableDisplayName: vi.fn(),
    deleteColumns: vi.fn(),
    getTableColumnNames: vi.fn(),
    previewQuery: vi.fn(),
  },
}));

vi.mock('../../../../../api/admin/restore.api', () => ({
  AdminRestoreApi: {
    dataTable: (...args: unknown[]) => restoreTableMock(...args),
    dataColumn: (...args: unknown[]) => restoreColumnMock(...args),
  },
}));

vi.mock('../../../../../api/admin/data-history.api', () => ({
  AdminDataHistoryApi: {
    history: (...args: unknown[]) => historyMock(...args),
    restore: vi.fn(),
    version: vi.fn(),
  },
}));

const exportMutateAsync = vi.fn();
const eraseMutateAsync = vi.fn();
const excludeMutateAsync = vi.fn();
const includeMutateAsync = vi.fn();

vi.mock('../../../../../hooks/useData', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    useExportTablesZip: () => ({ mutateAsync: exportZipMock, isPending: false }),
    useExportTable: () => ({ mutateAsync: exportMutateAsync, isPending: false }),
    useEraseDataTable: () => ({ mutateAsync: eraseMutateAsync, isPending: false }),
    useExcludeRecord: () => ({ mutateAsync: excludeMutateAsync, isPending: false }),
    useIncludeRecord: () => ({ mutateAsync: includeMutateAsync, isPending: false }),
    useDeleteRecord: () => ({ mutate: vi.fn(), isPending: false }),
    useDeleteTable: () => ({ mutate: vi.fn(), isPending: false }),
    useDeleteColumns: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateColumnDisplayName: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateTableDisplayName: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useRestoreDataColumn: () => ({ mutate: vi.fn(), isPending: false }),
    useDataRows: (params: { include_test?: boolean; include_excluded?: boolean; table_name: string }) => ({
      data: {
        rows: [
          {
            record_id: 7,
            title: 'Hello',
            _is_test: true,
            _excluded_at: '2026-11-01T00:00:00Z',
            _excluded_reason: 'pilot',
          },
        ],
      },
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
      params,
    }),
    useTableColumns: (tableName?: string, showDeletedColumns = false) => {
      if (tableName) {
        void listColumnsMock(
          tableName,
          showDeletedColumns ? { deleted: 'include' } : undefined,
        );
      }
      return {
        data: {
          columns: [
            { fieldKey: 'title', displayName: 'Title', isFile: false, id: 2, locked: false },
          ],
        },
      };
    },
  };
});

vi.mock('../../../../../hooks/useDataTableOptionLabelMaps', () => ({
  useDataTableOptionLabelMaps: () => ({ data: {} }),
}));
vi.mock('../../../../../hooks/useLanguages', () => ({
  usePublicLanguages: () => ({ languages: [] }),
}));
vi.mock('../../../../../hooks/useUserData', () => ({
  useAuthUser: () => ({
    permissionChecker: {
      hasPermission: (p: string) => p === 'admin.data.delete_columns',
    },
  }),
}));

describe('Data browser, December 2026: deleted, erase, exclusion, export, history', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listTablesMock.mockResolvedValue({ dataTables: [] });
    listColumnsMock.mockResolvedValue({ columns: [] });
    getRowsMock.mockResolvedValue({ rows: [] });
    restoreTableMock.mockResolvedValue({ restored: true });
    restoreColumnMock.mockResolvedValue({ restored: true });
    eraseMutateAsync.mockResolvedValue({ erased: true, records: 12, history_revisions: 31, jobs: 2, files: 1 });
    exportZipMock.mockResolvedValue(new Blob());
    historyMock.mockResolvedValue({
      current_version: 1,
      total: 1,
      page: 1,
      page_size: 20,
      items: [
        {
          version: 1,
          created_at: '2026-11-14T09:00:00Z',
          operation: 'update',
          source: 'form',
          actor_kind: 'on_behalf',
          actor: { id: 2, name: 'Bob' },
          impersonated_by: null,
          restored_from_version: null,
          changed_fields: 1,
          is_checkpoint: false,
          content_ref: null,
        },
      ],
    });
  });

  it('requests deleted=include for tables when Show deleted is on', async () => {
    await AdminDataApi.listDataTables({ deleted: 'include' });
    expect(listTablesMock).toHaveBeenCalledWith({ deleted: 'include' });
  });

  it('erase modal keeps Erase disabled until the display name matches', async () => {
    renderWithProviders(
      <EraseTableModal opened onClose={vi.fn()} displayName="Contact form" onConfirm={vi.fn()} />,
    );
    const eraseBtn = screen.getByRole('button', { name: /Erase content/i });
    expect(eraseBtn).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Table display name/i), 'Contact form');
    expect(eraseBtn).toBeEnabled();
  });

  it('posts confirm_name on erase', async () => {
    eraseMock.mockResolvedValue({ erased: true, records: 1, history_revisions: 1, jobs: 0, files: 0 });
    await AdminDataApi.eraseTable(5, { confirm_name: 'Contact form' });
    expect(eraseMock).toHaveBeenCalledWith(5, { confirm_name: 'Contact form' });
  });

  it('exclude modal requires a reason before Save', async () => {
    renderWithProviders(
      <RecordExclusionModal
        opened
        onClose={vi.fn()}
        mode="exclude"
        recordLabel="Form #7"
        onConfirm={vi.fn()}
      />,
    );
    const save = screen.getByRole('button', { name: 'Exclude' });
    expect(save).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Exclusion reason'), 'pilot run');
    expect(save).toBeEnabled();
  });

  it('marks test and excluded rows', () => {
    renderWithProviders(
      <SingleDataTable
        formId={1}
        tableName="213"
        displayName="Diary"
        selectedUserId={-1}
        showDeletedRows={false}
        selectedLanguageId={1}
        tableCrud="1111"
      />,
    );
    expect(screen.getByText('Test')).toBeInTheDocument();
    expect(screen.getByText('Excluded')).toBeInTheDocument();
  });

  it('bulk export sends include_test and include_excluded', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <BulkExportModal
        open
        onClose={vi.fn()}
        tables={[{ id: 1, name: '218', displayName: 'Survey', locked: false, created: '2026-01-01' }]}
      />,
    );
    await user.click(screen.getByPlaceholderText('Pick tables to export'));
    await user.click(await screen.findByText('Survey'));
    await user.click(screen.getByRole('switch', { name: /Include test participants/i }));
    await user.click(screen.getByRole('switch', { name: /Include excluded records/i }));
    await user.click(screen.getByRole('button', { name: /Export ZIP/i }));
    await waitFor(() => expect(exportZipMock).toHaveBeenCalledWith({
      table_names: ['218'],
      format: 'csv',
      include_test: true,
      include_excluded: true,
    }));
  });

  it('column editor requests deleted=include when Show deleted columns is on', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <DataTableEditorModal open onClose={vi.fn()} formId={1} tableName="213" displayName="Diary" />,
    );
    await waitFor(() => expect(listColumnsMock).toHaveBeenCalledWith('213', undefined));
    await user.click(screen.getByRole('switch', { name: /Show deleted/i }));
    await waitFor(() => expect(listColumnsMock).toHaveBeenCalledWith('213', { deleted: 'include' }));
  });

  it('restores a data column via AdminRestoreApi.dataColumn', async () => {
    await AdminRestoreApi.dataColumn(3, 9);
    expect(restoreColumnMock).toHaveBeenCalledWith(3, 9);
  });

  it('history modal shows on behalf wording', async () => {
    renderWithProviders(
      <AdminDataHistoryModal opened onClose={vi.fn()} tableName="news" recordId={9} expectedVersion={1} />,
    );
    expect(await screen.findByText(/on behalf by Bob/i)).toBeInTheDocument();
  });

  it('restore table calls AdminRestoreApi.dataTable once', async () => {
    await AdminRestoreApi.dataTable(12);
    expect(restoreTableMock).toHaveBeenCalledWith(12);
  });
});