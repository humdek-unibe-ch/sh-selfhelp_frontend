/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState, type ReactNode } from 'react';
import { Button, Card, Group, Stack } from '@mantine/core';
import { IconRefresh, IconRestore } from '@tabler/icons-react';

function isEmptyFilterValue(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

function sameFilterValue(a: unknown, b: unknown): boolean {
  if (a === b || (isEmptyFilterValue(a) && isEmptyFilterValue(b))) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => sameFilterValue(item, b[index]));
  }
  return false;
}

/**
 * Whether a filter draft holds the same values as the applied filters, so Apply Filters can stay disabled until
 * something really changed. Compares values, not object identity: a draft rebuilt from the URL on every render is
 * still "unchanged". Empty string, null and undefined all mean "no filter"; arrays and dates compare by value.
 */
export function sameFilterValues(draft: object, applied: object): boolean {
  const a = draft as Record<string, unknown>;
  const b = applied as Record<string, unknown>;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    if (!sameFilterValue(a[key], b[key])) return false;
  }
  return true;
}

interface FilterActionsProps {
  onApply: () => void;
  onReset: () => void;
  /** Reloads the list. Return the reload's promise so Refresh can show its spinner until it settles. */
  onRefresh: () => unknown;
  isApplyDisabled?: boolean;
  showReset?: boolean;
}

/**
 * The buttons of the shared filter card. Refresh shows a spinner only while a reload the person asked for runs
 * (DESIGN.md Loading): background refetches show nothing, and Apply and Reset keep their labels.
 */
export function FilterActions({
  onApply,
  onReset,
  onRefresh,
  isApplyDisabled = false,
  showReset = true,
}: FilterActionsProps) {
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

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
        onClick={() => void refresh()}
        loading={refreshing}
        disabled={refreshing}
      >
        Refresh
      </Button>
    </Group>
  );
}

interface IFilterCardProps {
  /** The filter fields, each with a visible label. */
  children: ReactNode;
  /** Usually `<FilterActions />`. */
  actions: ReactNode;
}

/**
 * The filter card of every list screen (DESIGN.md): the labelled fields side by side, wrapping onto more lines
 * when they do not fit, and the buttons on a line of their own at the right, so a half-filled line never mixes
 * fields and buttons. A field that should take the free width sets `style={{ flex: '1 1 <min>px' }}`.
 */
export function FilterCard({ children, actions }: IFilterCardProps) {
  return (
    <Card withBorder p="md">
      <Stack gap="md">
        <Group gap="md" align="flex-end">
          {children}
        </Group>
        <Group justify="flex-end">{actions}</Group>
      </Stack>
    </Card>
  );
}
