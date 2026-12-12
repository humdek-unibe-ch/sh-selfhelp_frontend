/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Fragment, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Box, Button, Checkbox, Group, Pagination, Popover, Skeleton, Stack, Table, TableTbody, TableTd, TableTh, TableThead, TableTr, Text } from '@mantine/core';
import { IconColumns } from '@tabler/icons-react';
import { flexRender, type Row, type Table as TTable } from '@tanstack/react-table';
import './columnMeta';
import { AdminTableFooter } from './AdminTableFooter';
import { AdminTableSkeletonRows } from './AdminTableSkeletonRows';
import { ariaSort } from './SortHeader';
import classes from './AdminTable.module.css';

interface IAdminDataTableProps<TData> {
  table: TTable<TData>;
  /** Plural noun for the count, e.g. "users". */
  itemLabel: string;
  /** No data yet: placeholder rows instead of rows. */
  isFirstLoad: boolean;
  /** Loaded and no rows: `emptyState` shows under the column names. */
  isEmpty: boolean;
  emptyState: ReactNode;
  /** Omit while the page data is not there; the page bars then wait. */
  pagination?: { page: number; pageSize: number; totalPages: number; totalCount: number; onPageChange: (page: number) => void };
  /** Shown above the table, e.g. the bulk-action bar of selected rows. */
  aboveTable?: ReactNode;
  rowStyle?: (row: TData) => CSSProperties | undefined;
  /** A full-width row under a row, e.g. its details when expanded. */
  renderSubRow?: (row: Row<TData>) => ReactNode;
}

/**
 * The admin list table (DESIGN.md list screens): the page bar above and below the table, a Columns menu to hide
 * columns, column names that stay on top while the rows scroll inside a box no taller than the screen (so the
 * sideways scrollbar is in view too), the identifying column kept at the left edge when the table scrolls
 * sideways, placeholder rows on the first load and the empty state. The screen keeps its own columns, data and
 * filters; columns name themselves for the menu with `meta.label` and mark the identifying one with `meta.pinned`.
 */
export function AdminDataTable<TData>({
  table,
  itemLabel,
  isFirstLoad,
  isEmpty,
  emptyState,
  pagination,
  aboveTable,
  rowStyle,
  renderSubRow,
}: IAdminDataTableProps<TData>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const page = pagination?.page;

  // A new page starts at its first row, wherever the box was scrolled to.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [page]);

  // Labelled columns are listed; the core ones (`enableHiding: false`, e.g. ID and name) stay ticked and locked.
  const listed = table.getAllLeafColumns().filter((column) => column.columnDef.meta?.label);
  const hideable = listed.filter((column) => column.getCanHide());
  const hiddenCount = hideable.filter((column) => !column.getIsVisible()).length;
  const lockedHidden = listed.filter((column) => !column.getCanHide() && !column.getIsVisible()).map((column) => column.id).join(',');

  // A choice saved before a column became core must not hide it.
  useEffect(() => {
    if (!lockedHidden) return;
    table.setColumnVisibility((current) => ({ ...current, ...Object.fromEntries(lockedHidden.split(',').map((id) => [id, true])) }));
  }, [lockedHidden, table]);

  const columnsMenu = hideable.length > 0 && (
    <Popover position="bottom-end" shadow="md" withinPortal hideDetached={false}>
      <Popover.Target>
        <Button variant="subtle" color="gray" size="xs" leftSection={<IconColumns size={14} />}>
          {hiddenCount > 0 ? `Columns (${hiddenCount} hidden)` : 'Columns'}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs" role="group" aria-label="Show columns">
          <Text size="xs" fw={600} c="dimmed">
            Show columns
          </Text>
          {listed.map((column) => (
            <Checkbox
              key={column.id}
              size="xs"
              label={column.columnDef.meta?.label}
              checked={column.getCanHide() ? column.getIsVisible() : true}
              disabled={!column.getCanHide()}
              description={column.getCanHide() ? undefined : 'Always shown'}
              onChange={() => column.toggleVisibility()}
            />
          ))}
          <Group gap="xs">
            <Button variant="subtle" size="compact-xs" onClick={() => table.resetColumnVisibility()}>
              Reset to default
            </Button>
            {hiddenCount > 0 && (
              <Button variant="subtle" size="compact-xs" onClick={() => table.resetColumnVisibility(true)}>
                Show all
              </Button>
            )}
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );

  const pinClass = (pinned: boolean | undefined) => (pinned ? classes.pinnedCell : undefined);

  // Fixed columns: the sized ones keep their width, the one without a width takes the rest (at least 200 px), so
  // nothing moves when the placeholder rows turn into rows or the page changes.
  const visible = table.getVisibleLeafColumns();
  const minWidth = visible.reduce((sum, column) => sum + (column.columnDef.meta?.width ?? 200), 0);

  // Until the page data is there the bars keep their place, so the table does not jump when it arrives.
  const bar = (position: 'top' | 'bottom') =>
    pagination ? (
      <AdminTableFooter
        position={position}
        totalCount={pagination.totalCount}
        itemLabel={itemLabel}
        actions={position === 'top' ? columnsMenu : undefined}
        pagination={pagination}
      />
    ) : (
      <Group justify="space-between" wrap="wrap" gap="sm" className={position === 'top' ? classes.tableTopBar : classes.tableFooter}>
        <Skeleton height={14} width={170} radius="sm" />
        <Group gap="sm">
          {position === 'top' && columnsMenu}
          <Pagination total={1} size="sm" disabled withEdges={false} />
        </Group>
      </Group>
    );

  return (
    <div className={classes.tableWrapper}>
      {aboveTable}

      {bar('top')}

      <Box ref={scrollRef} className={`${classes.tableScrollContainer} ${classes.fitScreen}`}>
        <Table highlightOnHover stickyHeader verticalSpacing="sm" horizontalSpacing="md" className={classes.fixedLayout} miw={minWidth}>
          <TableThead>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableTr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableTh
                    key={header.id}
                    aria-sort={ariaSort(header.column)}
                    w={header.column.columnDef.meta?.width}
                    className={`${classes.tableHeader} ${pinClass(header.column.columnDef.meta?.pinned) ?? ''} ${header.column.id === 'actions' ? classes.actionsHeader : ''}`}
                  >
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableTh>
                ))}
              </TableTr>
            ))}
          </TableThead>
          <TableTbody>
            {isFirstLoad && <AdminTableSkeletonRows columns={table.getVisibleLeafColumns().length} />}
            {table.getRowModel().rows.map((row) => (
              <Fragment key={row.id}>
                <TableTr style={rowStyle?.(row.original)}>
                  {row.getVisibleCells().map((cell) => (
                    <TableTd
                      key={cell.id}
                      className={`${classes.tableCell} ${pinClass(cell.column.columnDef.meta?.pinned) ?? ''}`}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableTd>
                  ))}
                </TableTr>
                {renderSubRow?.(row)}
              </Fragment>
            ))}
          </TableTbody>
        </Table>
      </Box>

      {isEmpty && emptyState}

      {bar('bottom')}
    </div>
  );
}
