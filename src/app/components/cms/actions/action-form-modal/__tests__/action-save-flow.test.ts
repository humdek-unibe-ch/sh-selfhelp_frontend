/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { interpretSaveRefusal, mergeSavePayload } from '../action-save-flow';

function refusal(status: number, error: string, data?: Record<string, unknown>) {
    return {
        response: {
            status,
            data: { status, error, data },
        },
    };
}

describe('action save flow payload', () => {
    it('merges randomization_change and queued_jobs answers', () => {
        const base = { name: 'A' };
        expect(mergeSavePayload(base, { randomization_change: 'confirm', queued_jobs: 'keep' })).toEqual({
            name: 'A',
            randomization_change: 'confirm',
            queued_jobs: 'keep',
        });
    });

    it('reads randomization_locked then queued_jobs from Axios-like errors', () => {
        const arm = interpretSaveRefusal(refusal(409, 'randomization_locked', { assigned_count: 3 }));
        expect(arm.decision).toEqual({ kind: 'randomization_locked', assignedCount: 3 });

        const jobs = interpretSaveRefusal(refusal(409, 'queued_jobs_decision_required', { queued_count: 4, apply_text_possible: false }));
        expect(jobs.decision).toEqual({ kind: 'queued_jobs', queuedCount: 4, applyTextPossible: false });
    });

    it('detects apply_text_not_possible race', () => {
        const race = interpretSaveRefusal(refusal(400, 'apply_text_not_possible'));
        expect(race.isApplyTextRace).toBe(true);
        expect(race.decision).toBeNull();
    });
});