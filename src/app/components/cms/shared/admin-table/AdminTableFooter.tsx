/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useId } from 'react';
import { Group, Pagination, Select, Text } from '@mantine/core';
import classes from './AdminTable.module.css';

interface IAdminTableFooterProps {
  totalCount: number;
  /** Plural noun for the summary, e.g. "users", "groups". */
  itemLabel: string;
  /** Paging state. Omit for unpaginated lists: the footer then shows only the
   *  total count and renders no pager. */
  pagination?: {
    page: number;
    pageSize: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    /** Shows a "Rows per page" select next to the pager; the change applies at once (it is not a filter). */
    onPageSizeChange?: (pageSize: number) => void;
    /** Choices for "Rows per page". Defaults to 10, 20, 50 and 100. */
    pageSizeOptions?: number[];
  };
}

const DEFAULT_PAGE_SIZES = [10, 20, 50, 100];

/** Shared admin-table footer: count/range summary on the left; rows per page and
 *  the pager on the right. Sits inside `.tableWrapper`, below the table. Rows per
 *  page belongs here, not in the filter card: it changes how much is shown, not
 *  what, so it applies at once instead of waiting for Apply Filters. */
export function AdminTableFooter({
  totalCount,
  itemLabel,
  pagination,
}: IAdminTableFooterProps) {
  const pageSizeId = useId();
  const strong = (value: number) => (
    <Text span fw={700} c="var(--mantine-color-text)" inherit>
      {value}
    </Text>
  );

  let summary;
  if (totalCount === 0) {
    summary = `No ${itemLabel}`;
  } else if (pagination) {
    const from = (pagination.page - 1) * pagination.pageSize + 1;
    const to = Math.min(pagination.page * pagination.pageSize, totalCount);
    summary = (
      <>
        Showing{' '}
        <Text span fw={700} c="var(--mantine-color-text)" inherit>
          {from}&ndash;{to}
        </Text>{' '}
        of {strong(totalCount)} {itemLabel}
      </>
    );
  } else {
    summary = (
      <>
        Showing {strong(totalCount)} {itemLabel}
      </>
    );
  }

  return (
    <Group justify="space-between" wrap="wrap" gap="sm" className={classes.tableFooter}>
      <Text size="sm" c="dimmed">
        {summary}
      </Text>

      {pagination && (
        <Group gap="md" wrap="wrap">
          {pagination.onPageSizeChange && (
            <Group gap="xs" wrap="nowrap">
              <Text size="sm" c="dimmed" component="label" htmlFor={pageSizeId}>
                Rows per page
              </Text>
              <Select
                id={pageSizeId}
                size="xs"
                w={80}
                data={(pagination.pageSizeOptions ?? DEFAULT_PAGE_SIZES).map((size) => String(size))}
                value={String(pagination.pageSize)}
                onChange={(value) => value && pagination.onPageSizeChange?.(Number(value))}
                allowDeselect={false}
                withCheckIcon={false}
              />
            </Group>
          )}
          <Pagination
            value={pagination.page}
            onChange={pagination.onPageChange}
            total={Math.max(pagination.totalPages, 1)}
            size="sm"
            withEdges={false}
            siblings={1}
            boundaries={1}
          />
        </Group>
      )}
    </Group>
  );
}
