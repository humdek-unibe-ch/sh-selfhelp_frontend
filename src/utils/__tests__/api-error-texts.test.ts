/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import {
    ARMS_HIDDEN_EXPLANATION,
    describeApiError,
    getApiErrorCode,
    getApiErrorData,
    isApiErrorCode,
    nameTakenText,
} from '../api-error-texts';

/** The shape of an Axios error carrying the server's envelope: `error` the code, `message` the text (or the reason phrase). */
function refusal(status: number, error: string, data?: unknown, message = 'Conflict') {
    return { response: { status, data: { status, message, error, data } } };
}

describe('api error codes (contracts C3, C5, C6, C10, C18)', () => {
    it('reads the code from error, then data.code, then data.reason', () => {
        expect(getApiErrorCode(refusal(409, 'name_taken', { code: 'name_taken', kind: 'group', name: 'Team' }))).toBe('name_taken');
        expect(getApiErrorCode(refusal(409, 'job_redacted', { reason: 'job_redacted' }, 'The content of the job was removed; it cannot be sent again.'))).toBe('job_redacted');
        expect(getApiErrorCode(refusal(409, 'queued_jobs_decision_required', { queued_count: 3 }))).toBe('queued_jobs_decision_required');
        expect(getApiErrorCode({ response: { status: 400, data: { error: '', data: { reason: 'invalid_outcome' } } } })).toBe('invalid_outcome');
        expect(getApiErrorCode(new Error('network'))).toBeUndefined();
    });

    it('hands the domain data to the screen that must branch on a decision', () => {
        const error = refusal(409, 'queued_jobs_decision_required', { queued_count: 4, apply_text_possible: false });
        expect(getApiErrorData<{ queued_count: number }>(error)?.queued_count).toBe(4);
        expect(isApiErrorCode(error, 'queued_jobs_decision_required', 409)).toBe(true);
        expect(isApiErrorCode(error, 'queued_jobs_decision_required', 403)).toBe(false);
    });

    it('words 409 name_taken with the kind and the name the server sent (C3)', () => {
        const error = refusal(409, 'name_taken', { code: 'name_taken', kind: 'data table', name: 'diary' });
        expect(describeApiError(error, 'fallback')).toBe(nameTakenText({ kind: 'data table', name: 'diary' }));
        expect(describeApiError(error, 'fallback')).toContain('A live data table "diary" already exists.');
    });

    it('words 403 arms_hidden for the blinded caller (C10)', () => {
        expect(describeApiError(refusal(403, 'arms_hidden', { code: 'arms_hidden' }, 'Forbidden'), 'fallback')).toBe(ARMS_HIDDEN_EXPLANATION);
    });

    it('words on-behalf refusal reasons from data.reason (C6)', () => {
        expect(describeApiError(refusal(403, 'user_not_managed', { reason: 'on_behalf_not_allowed' }, 'Forbidden'), 'x')).toBe(
            'This form does not allow entry on behalf of a participant.',
        );
        expect(describeApiError(refusal(403, 'user_not_managed', { reason: 'on_behalf_not_permitted' }, 'Forbidden'), 'x')).toBe(
            'You may not enter records on behalf of others.',
        );
        expect(describeApiError(refusal(403, 'user_not_managed', { reason: 'not_managed' }, 'Forbidden'), 'x')).toBe(
            'You do not manage this participant, so nothing was saved for them.',
        );
        expect(describeApiError(refusal(400, 'invalid_on_behalf_of_user_id', { reason: 'invalid_on_behalf_of_user_id' }, 'Bad Request'), 'x')).toBe(
            'The participant could not be read. Choose the participant again.',
        );
    });

    it('prefers a text from the server over the wording of its code', () => {
        const sentence = 'A group named "Team" already exists.';
        expect(describeApiError(refusal(409, 'name_taken', { code: 'name_taken', kind: 'group', name: 'Team' }, sentence), 'fallback')).toBe(sentence);
        expect(describeApiError(refusal(403, 'arms_hidden', { code: 'arms_hidden' }, 'You may not see the arms.'), 'fallback')).toBe(
            'You may not see the arms.',
        );
    });

    it('shows the server text when it sent one, and the fallback for a bare reason phrase or nothing', () => {
        const redacted = refusal(409, 'job_redacted', { reason: 'job_redacted' }, 'The content of the job was removed; it cannot be sent again.');
        expect(describeApiError(redacted, 'fallback')).toBe('The content of the job was removed; it cannot be sent again.');
        expect(describeApiError(refusal(500, 'some_unknown_code', undefined, 'Internal Server Error'), 'fallback')).toBe('fallback');
        expect(describeApiError({}, 'fallback')).toBe('fallback');
    });
});
