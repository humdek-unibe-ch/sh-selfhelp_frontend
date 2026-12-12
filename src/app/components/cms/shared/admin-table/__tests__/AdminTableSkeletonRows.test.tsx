/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Table } from '@mantine/core';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { AdminTableSkeletonRows } from '../AdminTableSkeletonRows';

function renderRows(props: { columns: number; rows?: number }) {
  return renderWithProviders(
    <Table>
      <Table.Tbody>
        <AdminTableSkeletonRows {...props} />
      </Table.Tbody>
    </Table>,
  );
}

describe('AdminTableSkeletonRows', () => {
  it('fills the table shape on the first load: a first page of 20 rows with one cell per column', () => {
    renderRows({ columns: 4 });

    const rows = screen.getAllByTestId('admin-table-skeleton-row');
    expect(rows).toHaveLength(20);
    rows.forEach((row) => expect(row.querySelectorAll('td')).toHaveLength(4));
  });

  it('is hidden from screen readers, which hear the list once it has loaded', () => {
    renderRows({ columns: 2, rows: 3 });

    const rows = screen.getAllByTestId('admin-table-skeleton-row');
    expect(rows).toHaveLength(3);
    rows.forEach((row) => expect(row).toHaveAttribute('aria-hidden', 'true'));
    expect(screen.queryAllByRole('row')).toHaveLength(0);
  });
});
