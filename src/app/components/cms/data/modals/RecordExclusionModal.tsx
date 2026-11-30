/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Stack, Text, Textarea } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';

interface IRecordExclusionModalProps {
  opened: boolean;
  onClose: () => void;
  mode: 'exclude' | 'include';
  recordLabel: string;
  loading?: boolean;
  onConfirm: (reason: string) => Promise<void> | void;
}

export function RecordExclusionModal({
  opened,
  onClose,
  mode,
  recordLabel,
  loading = false,
  onConfirm,
}: IRecordExclusionModalProps) {
  const [reason, setReason] = useState('');
  const isExclude = mode === 'exclude';
  const disabled = isExclude && reason.trim() === '';

  const handleClose = () => {
    setReason('');
    onClose();
  };

  const handleSave = async () => {
    await onConfirm(reason.trim());
    setReason('');
  };

  return (
    <ModalWrapper
      opened={opened}
      onClose={handleClose}
      title={isExclude ? 'Exclude from analysis' : 'Include again'}
      onSave={handleSave}
      saveLabel={isExclude ? 'Exclude' : 'Include again'}
      onCancel={handleClose}
      isLoading={loading}
      disabled={disabled}
    >
      <Stack>
        <Text size="sm">
          Record <Text span fw={600}>{recordLabel}</Text>
          {isExclude
            ? ' will be left out of analysis reads and exports unless explicitly included.'
            : ' will be included in analysis reads and exports again.'}
        </Text>
        <Textarea
          aria-label={isExclude ? 'Exclusion reason' : 'Optional note'}
          label={isExclude ? 'Reason (required)' : 'Note (optional)'}
          value={reason}
          onChange={(event) => setReason(event.currentTarget.value)}
          minRows={3}
          required={isExclude}
        />
      </Stack>
    </ModalWrapper>
  );
}