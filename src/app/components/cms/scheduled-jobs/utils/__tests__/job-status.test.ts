/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { getJobStatusColor, getJobStatusLabel } from '../job-status';

describe('job-status helpers', () => {
  it('labels skipped and delivery_unknown with colours', () => {
    expect(getJobStatusLabel('skipped')).toBe('Skipped');
    expect(getJobStatusColor('skipped')).toBe('grape');
    expect(getJobStatusLabel('delivery_unknown')).toBe('Delivery unknown');
    expect(getJobStatusColor('Delivery unknown')).toBe('violet');
  });

  it('still renders an unknown status code', () => {
    expect(getJobStatusLabel('custom_future_status')).toBe('custom_future_status');
    expect(getJobStatusColor('custom_future_status')).toBe('gray');
  });
});