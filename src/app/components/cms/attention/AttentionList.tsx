/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useMemo, useState } from 'react';
import { Select, Stack, Tabs, Text, Anchor, ActionIcon, Tooltip } from '@mantine/core';
import Link from 'next/link';
import { getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table';
import { IconCheck } from '@tabler/icons-react';
import { PageHeader } from '../../shared/common/PageHeader';
import { EmptyState } from '../../shared/common/EmptyState';
import { appliedFilterCount, FilterActions, FilterCard, FilterToggleButton } from '../../shared/common/FilterControls';
import { FilterToggleSelect } from '../../shared/common/FilterToggleSelect';
import { AdminDataTable } from '../shared/admin-table';
import { useAdminColumnVisibility } from '../../../store/adminTableColumns.store';
import { useAttentionList, useAttentionOpenCount } from '../../../../hooks/useAttention';
import { useAuthUser } from '../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../types/auth/jwt-payload.types';
import type { IAttentionItem, TAttentionKind } from '../../../../shared';
import type { IAttentionListParams } from '../../../../api/admin/attention.api';
import { ARMS_HIDDEN_TEXT } from '../../../../utils/api-error-texts';
import { describeRevisionRef } from '../../../../utils/revision-refs';
import { ActionRefHistoryLink } from '../scheduled-jobs/action-ref-link/ActionRefHistoryLink';
import { ScheduledJobDetailsModal } from '../scheduled-jobs/scheduled-job-details-modal/ScheduledJobDetailsModal';
import { ATTENTION_KIND_LABELS, ATTENTION_KIND_SELECT_DATA, formatAttentionDetail } from './attention-words';
import { ResolveAttentionDialog } from './ResolveAttentionDialog';
import { AdminDateTime } from '../shared/admin-date-time';

type TTabStatus = 'open' | 'resolved';

interface IFilterDraft {
  kind?: TAttentionKind;
  include_test: boolean;
  page_size: number;
}

const DEFAULT_PAGE_SIZE = 20;
const DEFAULT_DRAFT: IFilterDraft = { include_test: false, page_size: DEFAULT_PAGE_SIZE };

export function AttentionList() {
  const { permissionChecker } = useAuthUser();
  const canManage = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_SCHEDULED_JOB_MANAGE) ?? false;
  const [tab, setTab] = useState<TTabStatus>('open');
  const [filterDraft, setFilterDraft] = useState<IFilterDraft>(DEFAULT_DRAFT);
  const [applied, setApplied] = useState<IAttentionListParams>({ status: 'open', page: 1, page_size: DEFAULT_PAGE_SIZE });
  const [resolveItem, setResolveItem] = useState<IAttentionItem | null>(null);
  const [jobModalId, setJobModalId] = useState<number | undefined>();

  const openCountQuery = useAttentionOpenCount();
  const listQuery = useAttentionList({ ...applied, status: tab });

  const items = useMemo(() => listQuery.data?.items ?? [], [listQuery.data]);
  const total = listQuery.data?.total ?? 0;
  const page = listQuery.data?.page ?? applied.page ?? 1;
  const pageSize = listQuery.data?.page_size ?? applied.page_size ?? DEFAULT_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const applyFilters = useCallback(() => {
    setApplied((prev) => ({
      ...prev,
      status: tab,
      kind: filterDraft.kind,
      include_test: filterDraft.include_test || undefined,
      page_size: filterDraft.page_size,
      page: 1,
    }));
  }, [filterDraft, tab]);

  const resetFilters = useCallback(() => {
    setFilterDraft(DEFAULT_DRAFT);
    setApplied({ status: tab, page: 1, page_size: DEFAULT_PAGE_SIZE });
  }, [tab]);

  const onTabChange = (value: string | null) => {
    const status = (value === 'resolved' ? 'resolved' : 'open') as TTabStatus;
    setTab(status);
    setApplied((prev) => ({ ...prev, status, page: 1 }));
  };

  const columns = useMemo<ColumnDef<IAttentionItem>[]>(
    () => [
      {
        id: 'kind',
        header: 'Kind',
        meta: { label: 'Kind', pinned: true, width: 180 },
        enableHiding: false,
        // The kinds are sentences ("A paused action has jobs that became due"), so they wrap as text; a badge would cut them.
        cell: ({ row }) => (
          <Text size="sm" fw={500}>
            {ATTENTION_KIND_LABELS[row.original.kind]}
          </Text>
        ),
      },
      {
        id: 'what',
        header: 'What',
        meta: { label: 'What' },
        cell: ({ row }) => {
          const item = row.original;
          return (
            <Stack gap={2}>
              {item.action_name || item.action_ref ? (
                <ActionRefHistoryLink actionName={item.action_name} actionRef={item.action_ref} />
              ) : null}
              {item.record_ref ? (
                <Text size="xs" c="dimmed">
                  {describeRevisionRef(item.record_ref)}
                </Text>
              ) : null}
              {item.user_id ? (
                <Anchor component={Link} href={`/admin/users/${item.user_id}/timeline`} size="xs">
                  User {item.user_id}
                </Anchor>
              ) : null}
              {item.job_id ? (
                <Anchor component="button" type="button" size="xs" onClick={() => setJobModalId(item.job_id ?? undefined)}>
                  Job {item.job_id}
                </Anchor>
              ) : null}
            </Stack>
          );
        },
      },
      {
        id: 'detail',
        header: 'Detail',
        meta: { label: 'Detail', width: 220 },
        cell: ({ row }) =>
          row.original.detail_hidden ? (
            <Text size="sm" c="dimmed">
              {ARMS_HIDDEN_TEXT}
            </Text>
          ) : (
            <Text size="sm">{formatAttentionDetail(row.original.detail)}</Text>
          ),
      },
      {
        id: 'created_at',
        header: 'Created',
        meta: { label: 'Created', width: 140 },
        cell: ({ row }) => <AdminDateTime value={row.original.created_at} />,
      },
      ...(tab === 'resolved'
        ? [
            {
              id: 'resolution',
              header: 'Resolution',
              meta: { label: 'Resolution', width: 200 },
              cell: ({ row }) => {
                const item = row.original;
                return item.resolution === 'auto' ? (
                  <Text size="sm">Resolved automatically</Text>
                ) : (
                  <Stack gap={2}>
                    <Text size="sm">
                      Handled by user {item.resolved_by_user_id ?? '—'} on{' '}
                      {item.resolved_at ? <AdminDateTime value={item.resolved_at} inherit /> : '—'}
                    </Text>
                    {item.note ? (
                      <Text size="xs" c="dimmed">
                        {item.note}
                      </Text>
                    ) : null}
                  </Stack>
                );
              },
            } satisfies ColumnDef<IAttentionItem>,
          ]
        : []),
      ...(tab === 'open' && canManage
        ? [
            {
              id: 'actions',
              header: 'Actions',
              meta: { width: 90 },
              enableHiding: false,
              cell: ({ row }) => (
                <Tooltip label="Mark as handled" withArrow>
                  <ActionIcon aria-label="Mark as handled" variant="subtle" onClick={() => setResolveItem(row.original)}>
                    <IconCheck size={16} />
                  </ActionIcon>
                </Tooltip>
              ),
            } satisfies ColumnDef<IAttentionItem>,
          ]
        : []),
    ],
    [tab, canManage],
  );

  const { columnVisibility, onColumnVisibilityChange, defaultColumnVisibility } = useAdminColumnVisibility('attention');
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table's useReactTable returns non-memoizable functions by design; React Compiler intentionally skips memoizing here
  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (item) => String(item.id),
    manualPagination: true,
    state: { columnVisibility },
    onColumnVisibilityChange,
    initialState: { columnVisibility: defaultColumnVisibility },
  });

  const emptyCopy = useMemo(
    () =>
      tab === 'open'
        ? {
            title: 'Nothing needs your attention',
            description: 'When planning or delivery needs a person, items will appear here.',
          }
        : {
            title: 'No resolved items',
            description: 'Items that closed automatically or were handled appear here.',
          },
    [tab],
  );

  return (
    <div>
      <Stack gap="md">
        <PageHeader
          title="Needs attention"
          subtitle="Planning and delivery items that need a person"
          badge={openCountQuery.data}
          badgeLoading={openCountQuery.isLoading}
          badgeAriaLabel="open items"
        >
          <FilterToggleButton
            screenId="attention"
            appliedCount={appliedFilterCount({ kind: applied.kind, include_test: applied.include_test || undefined }, {})}
          />
        </PageHeader>

        <Tabs value={tab} onChange={onTabChange}>
          <Tabs.List>
            <Tabs.Tab value="open">Open</Tabs.Tab>
            <Tabs.Tab value="resolved">Resolved</Tabs.Tab>
          </Tabs.List>
        </Tabs>

        <FilterCard
          screenId="attention"
          actions={
            <FilterActions
              onApply={applyFilters}
              onReset={resetFilters}
              onRefresh={() => listQuery.refetch()}
              isApplyDisabled={
                applied.kind === filterDraft.kind &&
                Boolean(applied.include_test) === filterDraft.include_test &&
                (applied.page_size ?? DEFAULT_PAGE_SIZE) === filterDraft.page_size
              }
            />
          }
        >
          <Select
            label="Kind"
            w={260}
            placeholder="All kinds"
            clearable
            data={ATTENTION_KIND_SELECT_DATA}
            value={filterDraft.kind ?? null}
            onChange={(value) =>
              setFilterDraft((prev) => ({
                ...prev,
                kind: (value as TAttentionKind | null) ?? undefined,
              }))
            }
          />
          <FilterToggleSelect
            ariaLabel="Test participants"
            label="Test participants"
            offLabel="Hide test participants"
            onLabel="Include test participants"
            checked={filterDraft.include_test}
            onChange={(includeTest) => setFilterDraft((prev) => ({ ...prev, include_test: includeTest }))}
          />
          <Select
            label="Rows per page"
            value={String(filterDraft.page_size)}
            onChange={(value) => setFilterDraft((prev) => ({ ...prev, page_size: Number(value ?? DEFAULT_PAGE_SIZE) }))}
            data={['10', '20', '50', '100']}
            withCheckIcon={false}
            allowDeselect={false}
            w={110}
          />
        </FilterCard>

        <AdminDataTable
          table={table}
          itemLabel="items"
          isFirstLoad={listQuery.data === undefined && listQuery.isFetching}
          isEmpty={listQuery.data !== undefined && items.length === 0}
          emptyState={<EmptyState title={emptyCopy.title} description={emptyCopy.description} />}
          pagination={
            listQuery.data
              ? {
                  page,
                  pageSize,
                  totalPages,
                  totalCount: total,
                  onPageChange: (p) => setApplied((prev) => ({ ...prev, page: p })),
                }
              : undefined
          }
        />
      </Stack>

      <ResolveAttentionDialog
        opened={resolveItem !== null}
        onClose={() => setResolveItem(null)}
        item={resolveItem}
      />

      <ScheduledJobDetailsModal
        opened={jobModalId !== undefined}
        onClose={() => setJobModalId(undefined)}
        jobId={jobModalId}
      />
    </div>
  );
}