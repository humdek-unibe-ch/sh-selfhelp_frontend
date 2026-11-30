/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { readActionDecision } from '../action-decisions';

function refusal(status: number, error: string, data?: unknown) {
    return { response: { status, data: { status, message: 'Conflict', error, data } } };
}

describe('readActionDecision (contract C5, C17)', () => {
    it('reads the queued-jobs question with its counts', () => {
        expect(
            readActionDecision(refusal(409, 'queued_jobs_decision_required', { queued_count: 5, apply_text_possible: true })),
        ).toEqual({ kind: 'queued_jobs', queuedCount: 5, applyTextPossible: true });
        expect(
            readActionDecision(refusal(409, 'queued_jobs_decision_required', { queued_count: 2, apply_text_possible: false })),
        ).toEqual({ kind: 'queued_jobs', queuedCount: 2, applyTextPossible: false });
    });

    it('reads the arm lock and the overdue question', () => {
        expect(readActionDecision(refusal(409, 'randomization_locked', { assigned_count: 12 }))).toEqual({
            kind: 'randomization_locked',
            assignedCount: 12,
        });
        expect(readActionDecision(refusal(409, 'overdue_decision_required', { overdue_count: 3 }))).toEqual({
            kind: 'overdue',
            overdueCount: 3,
        });
    });

    it('an ordinary refusal is not a question', () => {
        expect(readActionDecision(refusal(409, 'name_taken', { code: 'name_taken', kind: 'action', name: 'x' }))).toBeNull();
        expect(readActionDecision(refusal(400, 'apply_text_not_possible'))).toBeNull();
        // The same code with another status is not the server's question.
        expect(readActionDecision(refusal(403, 'randomization_locked', { assigned_count: 1 }))).toBeNull();
        expect(readActionDecision(new Error('network'))).toBeNull();
    });
});
