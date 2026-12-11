/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState, type ReactNode } from 'react';
import { Badge, Button, Card, Collapse, Group, Stack } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import { IconFilter, IconRefresh, IconRestore } from '@tabler/icons-react';
import { useFilterCardOpen } from '../../../store/filterCard.store';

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

/** Keys of a list's params that page or sort the list rather than filter it. */
const NOT_FILTERS = new Set(['page', 'pageSize', 'page_size', 'sort', 'sortBy', 'sortDirection', 'sort_direction']);

/**
 * How many filters differ from the screen's defaults, for the count on the Filters button. Paging and sorting
 * keys do not count; a default that filters (e.g. "open" items only) does not count either.
 */
export function appliedFilterCount(applied: object, defaults: object): number {
  const a = applied as Record<string, unknown>;
  const d = defaults as Record<string, unknown>;
  const keys = new Set([...Object.keys(a), ...Object.keys(d)]);
  let count = 0;
  for (const key of keys) {
    if (!NOT_FILTERS.has(key) && !sameFilterValue(a[key], d[key])) count += 1;
  }
  return count;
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
  /**
   * The list screen's id: the card is folded until the screen's `FilterToggleButton` (same id) opens it, and the
   * choice is kept per browser. Without it the card is always shown (e.g. inside a modal).
   */
  screenId?: string;
}

/**
 * The filter card of every list screen (DESIGN.md): the labelled fields side by side, wrapping onto more lines
 * when they do not fit, and the buttons on a line of their own at the right, so a half-filled line never mixes
 * fields and buttons. A field that should take the free width sets `style={{ flex: '1 1 <min>px' }}`.
 */
export function FilterCard({ children, actions, screenId }: IFilterCardProps) {
  const reduceMotion = useReducedMotion();
  const folding = useFilterCardOpen(screenId ?? '');
  const card = (
    <Card withBorder p="md">
      <Stack gap="md">
        <Group gap="md" align="flex-end">
          {children}
        </Group>
        <Group justify="flex-end">{actions}</Group>
      </Stack>
    </Card>
  );
  if (!screenId) return card;
  return (
    <Collapse expanded={folding.opened} id={`${screenId}-filters`} transitionDuration={reduceMotion ? 0 : 250}>
      {card}
    </Collapse>
  );
}

interface IFilterToggleButtonProps {
  /** The same id as the screen's `FilterCard`. */
  screenId: string;
  /** How many filters are applied (`appliedFilterCount`), shown so a folded card still says the list is filtered. */
  appliedCount: number;
}

/** The header button that opens and folds the screen's filter card (DESIGN.md filter card). */
export function FilterToggleButton({ screenId, appliedCount }: IFilterToggleButtonProps) {
  const { opened, toggle } = useFilterCardOpen(screenId);
  return (
    <Button
      variant={opened ? 'light' : 'default'}
      leftSection={<IconFilter size={16} />}
      rightSection={
        appliedCount > 0 ? (
          <Badge size="sm" circle aria-hidden="true">
            {appliedCount}
          </Badge>
        ) : undefined
      }
      aria-label={appliedCount > 0 ? `Filters, ${appliedCount} applied` : 'Filters'}
      aria-expanded={opened}
      aria-controls={`${screenId}-filters`}
      onClick={toggle}
    >
      Filters
    </Button>
  );
}
