/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { Button, Group } from '@mantine/core';
import { IconRefresh, IconRestore } from '@tabler/icons-react';

interface FilterActionsProps {
  onApply: () => void;
  onReset: () => void;
  onRefresh: () => void;
  isFetching: boolean;
  isApplyDisabled?: boolean;
  showReset?: boolean;
}

/**
 * The buttons of the shared filter card. Only Refresh shows the loading state while the list fetches; Apply and
 * Reset keep their labels, so the card never turns into three spinners.
 */
export function FilterActions({
  onApply,
  onReset,
  onRefresh,
  isFetching,
  isApplyDisabled = false,
  showReset = true,
}: FilterActionsProps) {
  return (
    // Wraps on a narrow screen so no button is cut off by the filter card.
    <Group gap="sm" justify="flex-end" wrap="wrap">
      <Button
        variant="filled"
        color="blue"
        onClick={onApply}
        disabled={isApplyDisabled}
      >
        Apply Filters
      </Button>

      {showReset && (
        <Button
          leftSection={<IconRestore size={16} />}
          color="gray"
          onClick={onReset}
        >
          Reset
        </Button>
      )}

      <Button
        variant="light"
        leftSection={<IconRefresh size={16} />}
        onClick={onRefresh}
        loading={isFetching}
        disabled={isFetching}
      >
        Refresh
      </Button>
    </Group>
  );
}