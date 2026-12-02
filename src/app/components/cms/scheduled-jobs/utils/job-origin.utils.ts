/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IScheduledJobPosition } from '../../../../../shared';
import { ARMS_HIDDEN_TEXT } from '../../../../../utils/api-error-texts';

/** Shown when `redacted_at` is set (C20); tooltip carries the date. */
export const CONTENT_REMOVED_TEXT = 'Content removed';

export const JOB_REDACTED_RESEND_TEXT =
  'The content of this job was removed, so it cannot be sent again.';

/** "Block 1 · Job 2 · Reminder 1 · repeat 3" from display indexes; blinded callers omit the block. */
export function formatJobPosition(position: IScheduledJobPosition | null | undefined): string {
  if (!position) {
    return '';
  }
  const parts: string[] = [];
  if (position.block !== null && position.block !== undefined) {
    parts.push(`Block ${position.block}`);
  }
  if (position.job !== null && position.job !== undefined) {
    parts.push(`Job ${position.job}`);
  }
  if (position.reminder !== null && position.reminder !== undefined) {
    parts.push(`Reminder ${position.reminder}`);
  }
  if (position.iteration !== null && position.iteration !== undefined && position.iteration > 0) {
    parts.push(`repeat ${position.iteration}`);
  }
  return parts.join(' · ');
}

/** Arm keys as badges, or the neutral hidden label when the server blinded the arm. */
export function formatJobArm(arm: string[] | null | undefined, armHidden?: boolean): string | null {
  if (armHidden) {
    return ARMS_HIDDEN_TEXT;
  }
  if (!arm || arm.length === 0) {
    return null;
  }
  return arm.join(', ');
}