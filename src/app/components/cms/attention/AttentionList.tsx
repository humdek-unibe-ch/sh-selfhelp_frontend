/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useMemo, useState } from 'react';
import { Badge, Select, Stack, Table, TableTbody, TableTd, TableTh, TableThead, TableTr, Tabs, Text, Anchor, ActionIcon, Box } from '@mantine/core';
import Link from 'next/link';
import { IconCheck } from '@tabler/icons-react';
import { PageHeader } from '../../shared/common/PageHeader';
import { EmptyState } from '../../shared/common/EmptyState';
import { appliedFilterCount, FilterActions, FilterCard, FilterToggleButton } from '../../shared/common/FilterControls';
import { FilterToggleSelect } from '../../shared/common/FilterToggleSelect';
import { adminTableClasses as tableStyles, AdminTableFooter, AdminTableSkeletonRows } from '../shared/admin-table';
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

type TTabStatus = 'open' | 'resolved';

interface IFilterDraft {
  kind?: TAttentionKind;
  include_test: boolean;
}

export function AttentionList() {
  const { permissionChecker } = useAuthUser();
  const canManage = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_SCHEDULED_JOB_MANAGE) ?? false;
  const [tab, setTab] = useState<TTabStatus>('open');
  const [filterDraft, setFilterDraft] = useState<IFilterDraft>({ include_test: false });
  const [applied, setApplied] = useState<IAttentionListParams>({ status: 'open', page: 1, page_size: 20 });
  const [resolveItem, setResolveItem] = useState<IAttentionItem | null>(null);
  const [jobModalId, setJobModalId] = useState<number | undefined>();

  const openCountQuery = useAttentionOpenCount();
  const listQuery = useAttentionList({ ...applied, status: tab });

  const items = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const page = listQuery.data?.page ?? applied.page ?? 1;
  const pageSize = listQuery.data?.page_size ?? applied.page_size ?? 20;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const applyFilters = useCallback(() => {
    setApplied((prev) => ({
      ...prev,
      status: tab,
      kind: filterDraft.kind,
      include_test: filterDraft.include_test || undefined,
      page: 1,
    }));
  }, [filterDraft, tab]);

  const resetFilters = useCallback(() => {
    setFilterDraft({ include_test: false });
    setApplied({ status: tab, page: 1, page_size: pageSize });
  }, [pageSize, tab]);

  const onTabChange = (value: string | null) => {
    const status = (value === 'resolved' ? 'resolved' : 'open') as TTabStatus;
    setTab(status);
    setApplied((prev) => ({ ...prev, status, page: 1 }));
  };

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
                Boolean(applied.include_test) === filterDraft.include_test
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
        </FilterCard>

        <Box className={tableStyles.tableWrapper}>
          <Table highlightOnHover className={tableStyles.tableScrollContainer}>
            <TableThead>
              <TableTr>
                <TableTh>Kind</TableTh>
                <TableTh>What</TableTh>
                <TableTh>Detail</TableTh>
                <TableTh>Created</TableTh>
                {tab === 'resolved' ? <TableTh>Resolution</TableTh> : null}
                {tab === 'open' && canManage ? <TableTh>Actions</TableTh> : null}
              </TableTr>
            </TableThead>
            <TableTbody>
              {/* First load: placeholder rows; a reload keeps the current rows (DESIGN.md Loading). */}
              {listQuery.data === undefined && listQuery.isFetching && (
                <AdminTableSkeletonRows columns={4 + (tab === 'resolved' ? 1 : 0) + (tab === 'open' && canManage ? 1 : 0)} />
              )}
              {items.map((item) => (
                <TableTr key={item.id}>
                  <TableTd>
                    <Badge variant="light">{ATTENTION_KIND_LABELS[item.kind]}</Badge>
                  </TableTd>
                  <TableTd>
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
                        <Anchor
                          component="button"
                          type="button"
                          size="xs"
                          onClick={() => setJobModalId(item.job_id ?? undefined)}
                        >
                          Job {item.job_id}
                        </Anchor>
                      ) : null}
                    </Stack>
                  </TableTd>
                  <TableTd>
                    {item.detail_hidden ? (
                      <Text size="sm" c="dimmed">
                        {ARMS_HIDDEN_TEXT}
                      </Text>
                    ) : (
                      <Text size="sm">{formatAttentionDetail(item.detail)}</Text>
                    )}
                  </TableTd>
                  <TableTd>
                    <Text size="sm">{new Date(item.created_at).toLocaleString()}</Text>
                  </TableTd>
                  {tab === 'resolved' ? (
                    <TableTd>
                      {item.resolution === 'auto' ? (
                        <Text size="sm">Resolved automatically</Text>
                      ) : (
                        <Stack gap={2}>
                          <Text size="sm">
                            Handled by user {item.resolved_by_user_id ?? '—'} on{' '}
                            {item.resolved_at ? new Date(item.resolved_at).toLocaleString() : '—'}
                          </Text>
                          {item.note ? (
                            <Text size="xs" c="dimmed">
                              {item.note}
                            </Text>
                          ) : null}
                        </Stack>
                      )}
                    </TableTd>
                  ) : null}
                  {tab === 'open' && canManage ? (
                    <TableTd>
                      <ActionIcon
                        aria-label="Mark as handled"
                        variant="subtle"
                        onClick={() => setResolveItem(item)}
                      >
                        <IconCheck size={16} />
                      </ActionIcon>
                    </TableTd>
                  ) : null}
                </TableTr>
              ))}
            </TableTbody>
          </Table>

          {listQuery.data !== undefined && items.length === 0 ? (
            <EmptyState title={emptyCopy.title} description={emptyCopy.description} />
          ) : null}

          <AdminTableFooter
            totalCount={total}
            itemLabel="items"
            pagination={{
              page,
              pageSize,
              totalPages,
              onPageChange: (p) => setApplied((prev) => ({ ...prev, page: p })),
            }}
          />
        </Box>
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