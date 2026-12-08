/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { Button, Group } from '@mantine/core';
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