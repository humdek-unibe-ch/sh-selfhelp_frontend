/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The questions the server asks before it writes to an action (contract C5, C17): the person must
 * answer, and the same request is sent again with the answer. Each is a `409` whose `data` carries
 * the numbers the dialog shows. A screen asks {@link readActionDecision}: a question means "open
 * the dialog", `null` means "an ordinary refusal, show its text".
 *
 * | `error`                          | answer sent again                          | data                                  |
 * | -------------------------------- | ------------------------------------------ | ------------------------------------- |
 * | `randomization_locked`           | `randomization_change: "confirm"`          | `assigned_count`                      |
 * | `queued_jobs_decision_required`  | `queued_jobs: keep | cancel | apply_text`   | `queued_count`, `apply_text_possible` |
 * | `overdue_decision_required`      | `overdue: send | skip` (resume)             | `overdue_count`                       |
 *
 * The server asks the arm lock first: it decides whether a version is written at all.
 *
 * @module utils/action-decisions
 */
import { getApiErrorCode, getApiErrorData, getApiErrorStatus } from './api-error-texts';

export type TActionDecisionRequest =
    | { kind: 'queued_jobs'; queuedCount: number; applyTextPossible: boolean }
    | { kind: 'randomization_locked'; assignedCount: number }
    | { kind: 'overdue'; overdueCount: number };

function count(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** The question behind a refusal, or `null` when the refusal is not a question. */
export function readActionDecision(error: unknown): TActionDecisionRequest | null {
    if (getApiErrorStatus(error) !== 409) {
        return null;
    }
    const data = getApiErrorData<Record<string, unknown>>(error);
    switch (getApiErrorCode(error)) {
        case 'queued_jobs_decision_required':
            return { kind: 'queued_jobs', queuedCount: count(data?.queued_count), applyTextPossible: data?.apply_text_possible === true };
        case 'randomization_locked':
            return { kind: 'randomization_locked', assignedCount: count(data?.assigned_count) };
        case 'overdue_decision_required':
            return { kind: 'overdue', overdueCount: count(data?.overdue_count) };
        default:
            return null;
    }
}
