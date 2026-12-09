/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table';
import { TableTd, TableTr } from '@mantine/core';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { useAdminColumnVisibility } from '../../../../../store/adminTableColumns.store';
import { AdminDataTable } from '../AdminDataTable';

interface IRow { id: number; name: string; email: string }

const columns: ColumnDef<IRow>[] = [
  { accessorKey: 'id', header: 'ID', meta: { label: 'ID' } },
  { accessorKey: 'name', header: 'Name', meta: { label: 'Name', pinned: true }, enableHiding: false },
  { accessorKey: 'email', header: 'Email', meta: { label: 'Email' } },
  { id: 'actions', header: 'Actions', cell: () => 'edit' },
];

// Each test uses its own table id: the column choices live in one store for the whole run.
function Harness({ tableId, defaultHidden = [] as string[], subRow = false }: { tableId: string; defaultHidden?: string[]; subRow?: boolean }) {
  const { columnVisibility, onColumnVisibilityChange, defaultColumnVisibility } = useAdminColumnVisibility(tableId, defaultHidden);
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table's useReactTable returns non-memoizable functions by design
  const table = useReactTable({
    data: [{ id: 1, name: 'qa_group_a', email: 'qa.user@selfhelp.test' }],
    columns,
    getCoreRowModel: getCoreRowModel(),
    state: { columnVisibility },
    onColumnVisibilityChange,
    initialState: { columnVisibility: defaultColumnVisibility },
  });
  return (
    <AdminDataTable
      table={table}
      itemLabel="rows"
      isFirstLoad={false}
      isEmpty={false}
      emptyState={null}
      pagination={{ page: 1, pageSize: 20, totalPages: 3, totalCount: 45, onPageChange: () => {} }}
      renderSubRow={subRow ? (row) => (
        <TableTr>
          <TableTd colSpan={table.getVisibleLeafColumns().length}>details of {row.original.name}</TableTd>
        </TableTr>
      ) : undefined}
    />
  );
}

const headers = () => screen.getAllByRole('columnheader').map((th) => th.textContent);

describe('AdminDataTable', () => {
  it('shows the page bar above and below the table, so paging needs no scrolling to the end', () => {
    renderWithProviders(<Harness tableId="bars" />);
    expect(screen.getAllByText(/of/, { selector: 'p' }).map((p) => p.textContent)).toEqual([
      'Showing 1–20 of 45 rows',
      'Showing 1–20 of 45 rows',
    ]);
  });

  it('opens without the default hidden columns and lets the person show them again', async () => {
    renderWithProviders(<Harness tableId="defaults" defaultHidden={['id']} />);
    expect(headers()).toEqual(['Name', 'Email', 'Actions']);

    await userEvent.click(screen.getByRole('button', { name: 'Columns (1 hidden)' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'ID' }));

    expect(headers()).toEqual(['ID', 'Name', 'Email', 'Actions']);

    await userEvent.click(await screen.findByRole('button', { name: 'Reset to default' }));
    expect(headers()).toEqual(['Name', 'Email', 'Actions']);
  });

  it('hides a column from the menu; columns without a label (actions) are not offered', async () => {
    renderWithProviders(<Harness tableId="hide" />);
    await userEvent.click(screen.getByRole('button', { name: 'Columns' }));
    // This table has no selection column: every checkbox is a column choice.
    const boxes = await screen.findAllByRole('checkbox');
    expect(boxes.map((box) => box.closest('.mantine-Checkbox-root')?.textContent)).toEqual(['ID', 'NameAlways shown', 'Email']);
    expect(boxes.every((box) => (box as HTMLInputElement).checked)).toBe(true);
    // The core column is listed but locked.
    expect(boxes.map((box) => (box as HTMLInputElement).disabled)).toEqual([false, true, false]);

    await userEvent.click(boxes[2]);

    expect(headers()).toEqual(['ID', 'Name', 'Actions']);
  });

  it('keeps the identifying column at the left edge when the table scrolls sideways', () => {
    renderWithProviders(<Harness tableId="pinned" />);
    const name = screen.getByRole('cell', { name: 'qa_group_a' });
    const email = screen.getByRole('cell', { name: 'qa.user@selfhelp.test' });
    expect(name.className).toMatch(/pinnedCell/);
    expect(email.className).not.toMatch(/pinnedCell/);
  });

  it('always shows a core column, even when an older saved choice hid it', () => {
    renderWithProviders(<Harness tableId="locked" defaultHidden={['name']} />);
    expect(headers()).toEqual(['ID', 'Name', 'Email', 'Actions']);
  });

  it('draws a full-width detail row under its row (expanded scheduled job)', () => {
    renderWithProviders(<Harness tableId="sub-row" subRow />);
    const rows = screen.getAllByRole('row').map((row) => row.textContent);
    expect(rows.at(-1)).toBe('details of qa_group_a');
    expect(rows.at(-2)).toContain('qa_group_a');
  });
});
