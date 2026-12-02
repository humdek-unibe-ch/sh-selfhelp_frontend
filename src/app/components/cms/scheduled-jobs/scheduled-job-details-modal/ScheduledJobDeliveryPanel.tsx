/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import type { IScheduledJobDetailData } from '../../../../../types/responses/admin/scheduled-jobs.types';
import { isDeliveryUnknownJob } from '../utils/job-status';
import { JOB_REDACTED_RESEND_TEXT } from '../utils/job-origin.utils';
import { useScheduledJobRights } from '../utils/useScheduledJobRights';
import { ResolveDeliveryDialog } from '../resolve-delivery-dialog/ResolveDeliveryDialog';

interface IScheduledJobDeliveryPanelProps {
  job: IScheduledJobDetailData;
}

export function ScheduledJobDeliveryPanel({ job }: IScheduledJobDeliveryPanelProps) {
  const { canManage } = useScheduledJobRights();
  const statusCode = typeof job.status === 'object' ? job.status.code : undefined;
  const statusValue = typeof job.status === 'object' ? job.status.value : String(job.status);
  const [outcome, setOutcome] = useState<'sent' | 'resend' | null>(null);

  if (!isDeliveryUnknownJob(statusValue, statusCode)) {
    return null;
  }

  if (!canManage) {
    return null;
  }

  const redacted = Boolean(job.redacted_at);

  return (
    <Paper p="md" withBorder data-testid="delivery-unknown-panel">
      <Stack gap="sm">
        <Title order={4}>Unknown delivery</Title>
        <Text size="sm">
          Somebody must decide whether the message was delivered or should be sent again.
        </Text>
        <Group>
          <Button onClick={() => setOutcome('sent')}>Mark as sent</Button>
          {redacted ? (
            <Text size="sm" c="dimmed">
              {JOB_REDACTED_RESEND_TEXT}
            </Text>
          ) : (
            <Button variant="light" onClick={() => setOutcome('resend')}>
              Send again
            </Button>
          )}
        </Group>
      </Stack>
      {outcome ? (
        <ResolveDeliveryDialog
          opened={outcome !== null}
          onClose={() => setOutcome(null)}
          jobId={job.id}
          outcome={outcome}
        />
      ) : null}
    </Paper>
  );
}