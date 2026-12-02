/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState } from 'react';
import { Alert, List, Stack, TextInput, ThemeIcon } from '@mantine/core';
import { IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import { CAN_BE_RESTORED_TEXT } from '../../shared/deleted-items';

interface IConfirmDeleteColumnsModalProps {
  open: boolean;
  onClose: () => void;
  tableDisplayName: string;
  columns: string[];
  onConfirm: () => Promise<void> | void;
  loading?: boolean;
}

export function ConfirmDeleteColumnsModal({ open, onClose, tableDisplayName, columns, onConfirm, loading = false }: IConfirmDeleteColumnsModalProps) {
  const [confirm, setConfirm] = useState('');
  const disabled = confirm !== tableDisplayName || columns.length === 0;

  const handleConfirm = async () => {
    await onConfirm();
    setConfirm('');
  };

  return (
    <ModalWrapper
      opened={open}
      onClose={onClose}
      title={`Delete ${columns.length} column(s)`}
      onDelete={handleConfirm}
      onCancel={onClose}
      deleteLabel="Delete Columns"
      deleteVariant="filled"
      isLoading={loading}
      disabled={disabled}
    >
      <Stack>
        <Alert variant="light" color="orange" icon={<IconAlertTriangle />}>
          This marks the selected columns deleted in &quot;{tableDisplayName}&quot;. They take no more writes while
          marked. {CAN_BE_RESTORED_TEXT} Type the table name to confirm.
        </Alert>
        <List
          spacing="xs"
          icon={<ThemeIcon size={16} radius="xl" color="gray"><IconCircleCheck size={12} /></ThemeIcon>}
        >
          {columns.map((c) => (
            <List.Item key={c}>{c}</List.Item>
          ))}
        </List>
        <TextInput aria-label="Table name to confirm" value={confirm} onChange={(e) => setConfirm(e.currentTarget.value)} placeholder={tableDisplayName} />
      </Stack>
    </ModalWrapper>
  );
}
