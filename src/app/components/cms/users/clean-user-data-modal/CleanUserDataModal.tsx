/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Alert, List, Stack, Text, TextInput } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';

interface ICleanUserDataModalProps {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  userEmail: string;
  isLoading: boolean;
}

/** Cleaning keeps the account but destroys everything the user produced, and
 *  the row stays in the list afterwards — so a misclick would otherwise be
 *  silent. Spell out what goes and require the email, like the delete flow. */
export function CleanUserDataModal({
  opened,
  onClose,
  onConfirm,
  userEmail,
  isLoading,
}: ICleanUserDataModalProps) {
  const [confirmEmail, setConfirmEmail] = useState('');

  const handleClose = () => {
    setConfirmEmail('');
    onClose();
  };

  return (
    <ModalWrapper
      opened={opened}
      onClose={handleClose}
      title="Clean user data"
      size="md"
      onDelete={onConfirm}
      deleteLabel="Clean user data"
      deleteVariant="filled"
      onCancel={handleClose}
      isLoading={isLoading}
      disabled={confirmEmail !== userEmail}
      disableScroll
    >
      <Stack gap="md">
        <Alert color="red" icon={<IconAlertTriangle size={16} />}>
          This cannot be undone.
        </Alert>

        <div>
          <Text size="sm" mb={4}>
            Cleaning the data of <strong>{userEmail}</strong> will change stored content as follows.
            The user account itself is kept.
          </Text>
          <List size="sm" spacing={4}>
            <List.Item>
              <strong>Erased:</strong> form data records and fields, scheduled actions owned by the person
              (and recipients that pointed at them), trigger log entries, randomization assignments,
              needs-attention items, history of their own records, navigation state, request log entries,
              and files they uploaded through forms.
            </List.Item>
            <List.Item>
              <strong>Detached but kept:</strong> activity entries, access audit entries, and history actor
              links on other people&apos;s records — the rows stay and lose the link to this person.
            </List.Item>
            <List.Item>
              <strong>Kept with text removed:</strong> scheduled messages about the person that went to other
              recipients (queued ones are cancelled).
            </List.Item>
          </List>
        </div>

        <TextInput
          label="Type the user's email to confirm"
          placeholder={userEmail}
          value={confirmEmail}
          onChange={(e) => setConfirmEmail(e.currentTarget.value)}
          error={confirmEmail && confirmEmail !== userEmail ? 'Email does not match' : null}
        />
      </Stack>
    </ModalWrapper>
  );
}
