/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { TAttentionKind } from '../../../../shared';

export const ATTENTION_KIND_LABELS: Readonly<Record<TAttentionKind, string>> = {
  planning_failed: 'A job could not be planned',
  delivery_failed: 'A delivery failed',
  delivery_unknown: 'A delivery is unknown',
  condition_error: 'A condition raised an error',
  paused_overdue: 'A paused action has jobs that became due',
  missing_record_date: 'A record has no date for a job',
};

const KIND_OPTIONS: Array<{ value: TAttentionKind; label: string }> = (
  Object.entries(ATTENTION_KIND_LABELS) as Array<[TAttentionKind, string]>
).map(([value, label]) => ({ value, label }));

export const ATTENTION_KIND_SELECT_DATA = KIND_OPTIONS;

/** "overdue_count" reads as "Overdue count": the server's detail keys, as plain words. */
function detailKeyWords(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function detailValueText(value: unknown): string {
  return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value);
}

/** Format `detail` as "Key: value" parts; hidden detail is not formatted here. */
export function formatAttentionDetail(detail: Record<string, unknown>): string {
  const entries = Object.entries(detail);
  if (entries.length === 0) {
    return '—';
  }
  return entries.map(([key, value]) => `${detailKeyWords(key)}: ${detailValueText(value)}`).join(' · ');
}