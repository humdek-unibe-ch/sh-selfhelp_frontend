/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { Select } from '@mantine/core';

interface IFilterToggleSelectProps {
  /** Names the choice for screen readers, e.g. "Deleted groups". */
  ariaLabel: string;
  /** A visible label above the select, for filter rows whose other fields have labels too ("Kind"). */
  label?: string;
  /** The default option, shown when off: "Hide deleted". */
  offLabel: string;
  /** The option that turns the filter on: "Include deleted". */
  onLabel: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  'data-testid'?: string;
}

/**
 * An on/off filter of the shared filter card, drawn as a select with two plain options so it looks and
 * behaves like the other filters (same height, same control) instead of a switch among dropdowns. It is part
 * of the filter draft: the caller applies it with Apply Filters.
 */
export function FilterToggleSelect({
  ariaLabel,
  label,
  offLabel,
  onLabel,
  checked,
  onChange,
  disabled = false,
  ...rest
}: IFilterToggleSelectProps) {
  return (
    <Select
      label={label}
      aria-label={label ? undefined : ariaLabel}
      data={[
        { value: 'off', label: offLabel },
        { value: 'on', label: onLabel },
      ]}
      value={checked ? 'on' : 'off'}
      onChange={(value) => onChange(value === 'on')}
      allowDeselect={false}
      disabled={disabled}
      w={220}
      data-testid={rest['data-testid']}
    />
  );
}
