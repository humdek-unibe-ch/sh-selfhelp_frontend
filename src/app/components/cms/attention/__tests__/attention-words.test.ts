/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { ATTENTION_KIND_LABELS, formatAttentionDetail } from '../attention-words';

describe('formatAttentionDetail', () => {
  it('writes the detail keys as plain words', () => {
    expect(formatAttentionDetail({ overdue_count: 3 })).toBe('Overdue count: 3');
    expect(formatAttentionDetail({ reason: 'timeout', message: 'SMTP refused the recipient' })).toBe(
      'Reason: timeout · Message: SMTP refused the recipient',
    );
  });

  it('prints a nested value as JSON, not as [object Object]', () => {
    expect(formatAttentionDetail({ blocks: { a: 1 } })).toBe('Blocks: {"a":1}');
  });

  it('shows a dash when the server sent no detail', () => {
    expect(formatAttentionDetail({})).toBe('—');
  });
});

describe('ATTENTION_KIND_LABELS', () => {
  it('has a plain sentence for every server kind', () => {
    expect(Object.keys(ATTENTION_KIND_LABELS).sort()).toEqual([
      'condition_error',
      'delivery_failed',
      'delivery_unknown',
      'missing_record_date',
      'paused_overdue',
      'planning_failed',
    ]);
  });
});
