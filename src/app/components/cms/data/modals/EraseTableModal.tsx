/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Alert, Stack, Text, TextInput } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';

interface IEraseTableModalProps {
  opened: boolean;
  onClose: () => void;
  displayName: string;
  loading?: boolean;
  errorMessage?: string | null;
  onConfirm: (confirmName: string) => Promise<void> | void;
}

export function EraseTableModal({
  opened,
  onClose,
  displayName,
  loading = false,
  errorMessage = null,
  onConfirm,
}: IEraseTableModalProps) {
  const [confirmName, setConfirmName] = useState('');
  const disabled = confirmName !== displayName;

  const handleClose = () => {
    setConfirmName('');
    onClose();
  };

  const handleErase = async () => {
    if (disabled) {
      return;
    }
    await onConfirm(confirmName);
    setConfirmName('');
  };

  return (
    <ModalWrapper
      opened={opened}
      onClose={handleClose}
      title="Erase table content"
      onDelete={handleErase}
      onCancel={handleClose}
      deleteLabel="Erase content"
      deleteVariant="filled"
      isLoading={loading}
      disabled={disabled}
    >
      <Stack>
        <Alert variant="light" color="red" icon={<IconAlertTriangle />} title="Permanent — not restorable">
          <Text size="sm">
            This erases all rows, cells, record history and files of <Text span fw={600}>{displayName}</Text> for good.
            Scheduled jobs that pointed at those rows are redacted and queued ones are cancelled. The table itself stays
            (marked deleted) and an audit row is written.
          </Text>
          <Text size="sm" mt="xs">
            <Text span fw={600}>Delete table</Text> only marks the table deleted and can be restored — use that when you
            want a reversible step. Erase is the destructive one.
          </Text>
          <Text size="sm" mt="xs">
            Type the table display name exactly to confirm: <Text span fw={600}>{displayName}</Text>
          </Text>
        </Alert>
        {errorMessage && (
          <Alert color="red" variant="light">
            {errorMessage}
          </Alert>
        )}
        <TextInput
          aria-label="Table display name to confirm erase"
          value={confirmName}
          onChange={(event) => setConfirmName(event.currentTarget.value)}
          placeholder={displayName}
        />
      </Stack>
    </ModalWrapper>
  );
}