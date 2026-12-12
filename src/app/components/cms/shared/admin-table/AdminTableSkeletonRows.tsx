/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Skeleton, TableTd, TableTr } from '@mantine/core';

interface IAdminTableSkeletonRowsProps {
  /** Number of visible columns, so each placeholder row has the table's shape. */
  columns: number;
  rows?: number;
}

/**
 * Placeholder rows for an admin table's first load (DESIGN.md Loading): grey bars in the table's own columns
 * instead of a spinner over an empty table. Render them only while there is no data yet; on a reload the current
 * rows stay visible. Hidden from screen readers, which hear the list once it is there. The default of 20 is the
 * lists' first page size, so the placeholder fills the screen like the rows that replace it.
 */
export function AdminTableSkeletonRows({ columns, rows = 20 }: IAdminTableSkeletonRowsProps) {
  return (
    <>
      {Array.from({ length: rows }, (_, row) => (
        <TableTr key={row} aria-hidden="true" data-testid="admin-table-skeleton-row">
          {Array.from({ length: columns }, (_, column) => (
            <TableTd key={column}>
              <Skeleton height={12} radius="sm" width={column === 0 ? '70%' : '50%'} />
            </TableTd>
          ))}
        </TableTr>
      ))}
    </>
  );
}
