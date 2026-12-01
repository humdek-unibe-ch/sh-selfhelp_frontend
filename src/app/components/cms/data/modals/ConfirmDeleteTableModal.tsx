/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState } from 'react';
import { Alert, Text, TextInput, Stack } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import { CAN_BE_RESTORED_TEXT } from '../../shared/deleted-items';

interface IConfirmDeleteTableModalProps {
  open: boolean;
  onClose: () => void;
  displayName: string;
  onConfirm: () => Promise<void> | void;
  loading?: boolean;
}

export function ConfirmDeleteTableModal({ open, onClose, displayName, onConfirm, loading = false }: IConfirmDeleteTableModalProps) {
  const [confirm, setConfirm] = useState('');
  const disabled = confirm !== displayName;

  const handleConfirm = async () => {
    await onConfirm();
    setConfirm('');
  };

  return (
    <ModalWrapper
      opened={open}
      onClose={onClose}
      title="Mark table deleted"
      onDelete={handleConfirm}
      onCancel={onClose}
      deleteLabel="Mark deleted"
      deleteVariant="filled"
      isLoading={loading}
      disabled={disabled}
    >
      <Stack>
        <Alert variant="light" color="orange" icon={<IconAlertTriangle />} title="Marks the table — does not remove it">
          <Text size="sm">
            You are about to mark the data table <Text span fw={600}>{displayName}</Text> as deleted. It takes no more
            writes while marked. {CAN_BE_RESTORED_TEXT}
          </Text>
          <Text size="sm" mt="xs">
            To confirm, type the table display name exactly: <Text span fw={600}>{displayName}</Text>
          </Text>
        </Alert>
        <TextInput aria-label="Table name to confirm" value={confirm} onChange={(e) => setConfirm(e.currentTarget.value)} placeholder={displayName} />
      </Stack>
    </ModalWrapper>
  );
}
