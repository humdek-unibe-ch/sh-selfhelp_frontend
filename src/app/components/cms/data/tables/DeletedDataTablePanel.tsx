/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Group, Stack, Text } from '@mantine/core';
import {
  CAN_BE_RESTORED_TEXT,
  DeletedBadge,
  DELETED_ROW_STYLE,
  RestoreActionIcon,
} from '../../shared/deleted-items';

interface IDeletedDataTablePanelProps {
  displayName: string;
  deletedAt?: string | null;
  canRestore: boolean;
  restoreLoading: boolean;
  onRestore: () => void;
}

export function DeletedDataTablePanel({
  displayName,
  deletedAt,
  canRestore,
  restoreLoading,
  onRestore,
}: IDeletedDataTablePanelProps) {
  return (
    <Stack gap="sm" style={DELETED_ROW_STYLE} data-testid="deleted-data-table-panel">
      <Group gap="xs">
        <Text fw={600}>{displayName}</Text>
        <DeletedBadge deletedAt={deletedAt} />
      </Group>
      <Text size="sm" c="dimmed">
        This table is marked deleted and accepts no new writes. Its rows are not loaded here.
        {canRestore ? ` ${CAN_BE_RESTORED_TEXT}` : ' You need the data delete right to restore it.'}
      </Text>
      {canRestore && (
        <Group justify="flex-end">
          <RestoreActionIcon itemLabel={displayName} onRestore={onRestore} loading={restoreLoading} />
        </Group>
      )}
    </Stack>
  );
}