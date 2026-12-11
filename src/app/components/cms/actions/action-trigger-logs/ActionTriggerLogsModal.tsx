/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import {
  Alert,
  Anchor,
  Group,
  Pagination,
  ScrollArea,
  Stack,
  Table,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import Link from 'next/link';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import { EmptyState } from '../../../shared/common/EmptyState';
import { useActionArmsBlinded, useActionTriggerLogs } from '../../../../../hooks/useActions';
import { describeRevisionRef } from '../../../../../utils/revision-refs';
import { describeOutcomeReason } from '../../../../../utils/outcome-reasons';
import { ARMS_HIDDEN_EXPLANATION, isApiErrorCode } from '../../../../../utils/api-error-texts';
import { ActionOutcomeTree } from '../outcome-tree/ActionOutcomeTree';
import { ActionRefHistoryLink } from '../../scheduled-jobs/action-ref-link/ActionRefHistoryLink';
import { describeTriggerCode } from '../../../../../utils/trigger-words';
import { AdminDateTime } from '../../shared/admin-date-time';
import type { IActionTriggerLogItem } from '../../../../../types/responses/admin/actions.types';

const PAGE_SIZE = 20;

interface IActionTriggerLogsModalProps {
  opened: boolean;
  onClose: () => void;
  actionId: number;
  actionName: string;
}

function TriggerLogSummary({ item }: { item: IActionTriggerLogItem }) {
  if (item.outcome.planned) {
    return <Text size="sm">Planned</Text>;
  }
  const reason = item.outcome.reason ?? '';
  return (
    <Text size="sm">
      Planned nothing — {describeOutcomeReason(reason)}
    </Text>
  );
}

function TriggerLogRow({
  item,
  blinded,
}: {
  item: IActionTriggerLogItem;
  blinded: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <TableTr>
        <TableTd>
          <UnstyledButton
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Collapse outcome' : 'Expand outcome'}
          >
            <Group gap={4} wrap="nowrap">
              {expanded ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
              <TriggerLogSummary item={item} />
            </Group>
          </UnstyledButton>
        </TableTd>
        <TableTd>
          <AdminDateTime value={item.occurred_at} />
        </TableTd>
        <TableTd>
          <Text size="sm">{describeTriggerCode(item.trigger)}</Text>
        </TableTd>
        <TableTd>
          {item.id_users ? (
            <Anchor component={Link} href={`/admin/users/${item.id_users}/timeline`} size="sm">
              User {item.id_users}
            </Anchor>
          ) : (
            <Text size="sm" c="dimmed">
              —
            </Text>
          )}
        </TableTd>
        <TableTd>
          <Text size="sm">{item.record_ref ? describeRevisionRef(item.record_ref) : '—'}</Text>
        </TableTd>
        <TableTd>
          <ActionRefHistoryLink actionName={null} actionRef={item.action_ref} />
        </TableTd>
        <TableTd>
          <Text size="sm">{item.plan_job_id ?? '—'}</Text>
        </TableTd>
      </TableTr>
      {expanded ? (
        <TableTr>
          <TableTd colSpan={7} bg="light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-6))">
            <ActionOutcomeTree outcome={item.outcome} blinded={blinded} />
          </TableTd>
        </TableTr>
      ) : null}
    </>
  );
}

export function ActionTriggerLogsModal({
  opened,
  onClose,
  actionId,
  actionName,
}: IActionTriggerLogsModalProps) {
  const [page, setPage] = useState(1);
  // A blinded caller of a randomized action gets the outcome without arms and blocks; the tree says so.
  const blinded = useActionArmsBlinded(actionId, { enabled: opened && actionId > 0 });
  const query = useActionTriggerLogs(actionId, page, PAGE_SIZE, { enabled: opened && actionId > 0 });

  const close = () => {
    setPage(1);
    onClose();
  };

  const armsHidden = isApiErrorCode(query.error, 'arms_hidden', 403);
  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <ModalWrapper
      opened={opened}
      onClose={close}
      title={`Trigger log · ${actionName}`}
      size="xl"
      centered
      isLoading={query.isLoading}
    >
      {armsHidden ? (
        <Alert color="gray">{ARMS_HIDDEN_EXPLANATION}</Alert>
      ) : (
        <Stack gap="md">
          {!query.isLoading && items.length === 0 ? (
            <EmptyState title="Nothing triggered this action yet" description="Triggers will appear here when the action runs." />
          ) : (
            <ScrollArea h={420} type="auto" offsetScrollbars>
              <Table striped highlightOnHover>
                <TableThead>
                  <TableTr>
                    <TableTh>Outcome</TableTh>
                    <TableTh>Time</TableTh>
                    <TableTh>Trigger</TableTh>
                    <TableTh>User</TableTh>
                    <TableTh>Record</TableTh>
                    <TableTh>Action version</TableTh>
                    <TableTh>Plan job</TableTh>
                  </TableTr>
                </TableThead>
                <TableTbody>
                  {items.map((item) => (
                    <TriggerLogRow key={item.id} item={item} blinded={blinded} />
                  ))}
                </TableTbody>
              </Table>
            </ScrollArea>
          )}
          {total > PAGE_SIZE ? (
            <Group justify="center">
              <Pagination total={totalPages} value={page} onChange={setPage} />
            </Group>
          ) : null}
        </Stack>
      )}
    </ModalWrapper>
  );
}