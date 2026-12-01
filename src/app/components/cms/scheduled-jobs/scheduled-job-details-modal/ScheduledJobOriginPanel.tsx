/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Button, Divider, Group, Paper, Stack, Text, Title } from '@mantine/core';
import type { IScheduledJobDetailData } from '../../../../../types/responses/admin/scheduled-jobs.types';
import { describeRevisionRef, parseRevisionRef } from '../../../../../utils/revision-refs';
import { describeOutcomeReason } from '../../../../../utils/outcome-reasons';
import { ActionRefHistoryLink } from '../action-ref-link/ActionRefHistoryLink';
import { formatJobArm, formatJobPosition } from '../utils/job-origin.utils';
import { ActionTriggerLogsModal } from '../../actions/action-trigger-logs';

interface IScheduledJobOriginPanelProps {
  job: IScheduledJobDetailData;
  actionName?: string | null;
}

export function ScheduledJobOriginPanel({ job, actionName }: IScheduledJobOriginPanelProps) {
  const [triggerLogOpen, setTriggerLogOpen] = useState(false);
  const parsedAction = parseRevisionRef(job.action_ref);
  const armText = formatJobArm(job.arm, job.arm_hidden);
  const position = formatJobPosition(job.position);

  return (
  <>
    <Paper p="md" withBorder>
      <Title order={4} mb="md">
        Origin
      </Title>
      <Stack gap="sm">
        {job.action_ref ? (
          <Group>
            <Text size="sm" fw={500}>
              Action:
            </Text>
            <ActionRefHistoryLink actionName={actionName} actionRef={job.action_ref} />
          </Group>
        ) : null}
        {job.record_ref ? (
          <Group>
            <Text size="sm" fw={500}>
              Record:
            </Text>
            <Text size="sm">{describeRevisionRef(job.record_ref)}</Text>
          </Group>
        ) : null}
        {position ? (
          <Group>
            <Text size="sm" fw={500}>
              Position:
            </Text>
            <Text size="sm">{position}</Text>
          </Group>
        ) : null}
        {armText ? (
          <Group>
            <Text size="sm" fw={500}>
              Arm:
            </Text>
            <Text size="sm">{armText}</Text>
          </Group>
        ) : null}
        {job.attempt !== undefined && job.attempt !== null && job.attempt > 1 ? (
          <Group>
            <Text size="sm" fw={500}>
              Attempt:
            </Text>
            <Text size="sm">{job.attempt}</Text>
          </Group>
        ) : null}
        {job.reason ? (
          <Group align="flex-start">
            <Text size="sm" fw={500}>
              Reason:
            </Text>
            <Text size="sm">{describeOutcomeReason(job.reason)}</Text>
          </Group>
        ) : null}
        {job.trigger_log_id ? (
          <Group>
            <Text size="sm" fw={500}>
              Trigger log:
            </Text>
            <Text size="sm">#{job.trigger_log_id}</Text>
            {parsedAction ? (
              <Button size="xs" variant="light" onClick={() => setTriggerLogOpen(true)}>
                Open trigger log
              </Button>
            ) : null}
          </Group>
        ) : null}
        {job.subject_user_id &&
        job.subject_user_id !== (job.recipients?.[0]?.id_users ?? job.recipients?.[0]?.id) ? (
          <>
            <Divider />
            <Group>
              <Text size="sm" fw={500}>
                Subject user:
              </Text>
              <Text size="sm">{job.subject_user_id}</Text>
            </Group>
          </>
        ) : null}
      </Stack>
    </Paper>
    {parsedAction ? (
      <ActionTriggerLogsModal
        opened={triggerLogOpen}
        onClose={() => setTriggerLogOpen(false)}
        actionId={parsedAction.id}
        actionName={actionName ?? `Action ${parsedAction.id}`}
      />
    ) : null}
  </>
  );
}