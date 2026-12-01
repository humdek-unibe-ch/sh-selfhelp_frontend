/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Button, Group, Stack, Text, Textarea } from '@mantine/core';
import { ModalWrapper } from '../../shared/common/CustomModal/CustomModal';
import { useResolveAttention } from '../../../../hooks/useAttention';
import type { IAttentionItem } from '../../../../shared';

interface IResolveAttentionDialogProps {
  opened: boolean;
  onClose: () => void;
  item: IAttentionItem | null;
}

export function ResolveAttentionDialog({ opened, onClose, item }: IResolveAttentionDialogProps) {
  const [note, setNote] = useState('');
  const resolve = useResolveAttention();

  const close = () => {
    setNote('');
    onClose();
  };

  const submit = async () => {
    if (!item || note.trim() === '') {
      return;
    }
    await resolve.mutateAsync({ itemId: item.id, note: note.trim() });
    close();
  };

  return (
    <ModalWrapper opened={opened} onClose={close} title="Mark as handled" size="md" centered>
      <Stack gap="md">
        {item?.kind === 'delivery_unknown' ? (
          <Text size="sm" c="dimmed">
            This only closes the item and keeps your note. It does not send anything — use the job&apos;s
            &quot;Mark as sent&quot; or &quot;Send again&quot; when you are ready to decide delivery.
          </Text>
        ) : null}
        <Textarea
          label="Note"
          required
          minRows={3}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
          data-testid="resolve-attention-note"
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>
            Cancel
          </Button>
          <Button loading={resolve.isPending} disabled={note.trim() === ''} onClick={() => void submit()}>
            Mark as handled
          </Button>
        </Group>
      </Stack>
    </ModalWrapper>
  );
}