/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Badge, Stack, Text, Tooltip } from '@mantine/core';
import type { IScheduledJob } from '../../../../../types/responses/admin/scheduled-jobs.types';
import { describeRevisionRef } from '../../../../../utils/revision-refs';
import { describeOutcomeReason } from '../../../../../utils/outcome-reasons';
import { ActionRefHistoryLink } from '../action-ref-link/ActionRefHistoryLink';
import { CONTENT_REMOVED_TEXT, formatJobArm, formatJobPosition } from '../utils/job-origin.utils';
import { isDeliveryUnknownJob } from '../utils/job-status';
import { ARMS_HIDDEN_TEXT } from '../../../../../utils/api-error-texts';
import { formatAdminDateTimeFull } from '../../../../../utils/date-time.utils';

interface IScheduledJobOriginCellProps {
  job: IScheduledJob;
}

function shouldShowReason(job: IScheduledJob): boolean {
  const code = (job.status_code ?? job.status).toLowerCase().replace(/\s+/g, '_');
  return ['skipped', 'failed', 'deleted'].includes(code) && Boolean(job.reason);
}

export function ScheduledJobOriginCell({ job }: IScheduledJobOriginCellProps) {
  const armText = formatJobArm(job.arm, job.arm_hidden);
  const position = formatJobPosition(job.position);
  const recordText = job.record_ref ? describeRevisionRef(job.record_ref) : null;
  const deliveryUnknown = isDeliveryUnknownJob(job.status, job.status_code);

  return (
    <Stack gap={2}>
      {job.action_name || job.action_ref ? (
        <ActionRefHistoryLink actionName={job.action_name} actionRef={job.action_ref} />
      ) : (
        <Text size="sm" c="dimmed">
          —
        </Text>
      )}
      {recordText ? (
        <Text size="xs" c="dimmed">
          {recordText}
        </Text>
      ) : null}
      {position ? (
        <Text size="xs" c="dimmed">
          {position}
        </Text>
      ) : null}
      {armText ? (
        <Text size="xs" c={job.arm_hidden ? 'dimmed' : undefined}>
          {armText}
        </Text>
      ) : null}
      {job.attempt !== undefined && job.attempt !== null && job.attempt > 1 ? (
        <Text size="xs" c="dimmed">
          Attempt {job.attempt}
        </Text>
      ) : null}
      {shouldShowReason(job) && job.reason ? (
        <Text size="xs">{describeOutcomeReason(job.reason)}</Text>
      ) : null}
      {job.redacted_at ? (
        <Tooltip label={formatAdminDateTimeFull(job.redacted_at)}>
          <Text size="xs" c="dimmed">
            {CONTENT_REMOVED_TEXT}
          </Text>
        </Tooltip>
      ) : null}
      {deliveryUnknown ? (
        <Badge size="xs" color="violet" variant="light">
          Delivery unknown
        </Badge>
      ) : null}
      {job.arm_hidden && !armText ? (
        <Text size="xs" c="dimmed">
          {ARMS_HIDDEN_TEXT}
        </Text>
      ) : null}
    </Stack>
  );
}