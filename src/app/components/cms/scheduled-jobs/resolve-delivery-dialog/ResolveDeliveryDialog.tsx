/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Button, Group, Stack, Text, Textarea } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import type { IResolveDeliveryRequest } from '../../../../../shared';

type TResolveOutcome = IResolveDeliveryRequest['outcome'];
import { useResolveDeliveryMutation } from '../../../../../hooks/useScheduledJobs';
import { describeApiError } from '../../../../../utils/api-error-texts';
import { notifications } from '@mantine/notifications';

const OUTCOME_COPY: Record<TResolveOutcome, { title: string; body: string; confirm: string }> = {
  sent: {
    title: 'Mark as sent',
    body: 'Mark as sent closes the open attention item and keeps the job as delivered.',
    confirm: 'Mark as sent',
  },
  resend: {
    title: 'Send again',
    body: 'Send again plans the same message once more; the participant may receive it twice if the first one arrived.',
    confirm: 'Send again',
  },
};

interface IResolveDeliveryDialogProps {
  opened: boolean;
  onClose: () => void;
  jobId: number;
  outcome: TResolveOutcome;
}

export function ResolveDeliveryDialog({ opened, onClose, jobId, outcome }: IResolveDeliveryDialogProps) {
  const [note, setNote] = useState('');
  const mutation = useResolveDeliveryMutation();
  const copy = OUTCOME_COPY[outcome];

  const close = () => {
    setNote('');
    onClose();
  };

  const submit = async () => {
    if (note.trim() === '') {
      return;
    }
    try {
      await mutation.mutateAsync({ jobId, outcome, note: note.trim() });
      close();
    } catch (error: unknown) {
      notifications.show({
        title: 'Could not resolve delivery',
        message: describeApiError(error, 'The delivery could not be resolved.'),
        color: 'red',
      });
    }
  };

  return (
    <ModalWrapper opened={opened} onClose={close} title={copy.title} size="md" centered>
      <Stack gap="md">
        <Text size="sm">{copy.body}</Text>
        <Textarea
          label="Note"
          description="Required; kept in the job's transaction log."
          required
          minRows={3}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
          data-testid="resolve-delivery-note"
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>
            Cancel
          </Button>
          <Button loading={mutation.isPending} disabled={note.trim() === ''} onClick={() => void submit()}>
            {copy.confirm}
          </Button>
        </Group>
      </Stack>
    </ModalWrapper>
  );
}