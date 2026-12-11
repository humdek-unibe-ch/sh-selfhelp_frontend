/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { getApiErrorText, isHttpReasonPhrase, parseApiError } from '../mutation-error-handler';
import { getApiErrorCode } from '../api-error-texts';

/** One error contract: `error` is the code a client branches on, `message` the text a person reads. */
describe('getApiErrorText', () => {
    it('shows message, branches on error', () => {
        const err = { response: { status: 409, data: { error: 'group_name_taken', message: 'Group name already exists' } } };
        expect(getApiErrorText(err)).toBe('Group name already exists');
        expect(getApiErrorCode(err)).toBe('group_name_taken');
    });

    it('returns nothing when the envelope has no message, so callers use their own text', () => {
        expect(getApiErrorText({ response: { status: 409, data: { error: 'name_taken', message: '' } } })).toBeUndefined();
        expect(getApiErrorText(new Error('Network Error'))).toBeUndefined();
    });

    it('knows a bare HTTP reason phrase is not a text of its own', () => {
        expect(isHttpReasonPhrase('Conflict')).toBe(true);
        expect(isHttpReasonPhrase('Group name already exists')).toBe(false);
        expect(isHttpReasonPhrase(undefined)).toBe(false);
        expect(getApiErrorText({ response: { status: 400, data: { error: 'bad_request', message: 'Bad Request' } } })).toBeUndefined();
    });
});

/**
 * The asset upload/delete/import/export handlers route errors through
 * parseApiError so a permission denial shows the backend's real text instead
 * of a generic "Failed to delete asset".
 */
describe('parseApiError', () => {
    it('surfaces the backend `message` and an Access Denied title on 403', () => {
        const err = {
            response: {
                status: 403,
                data: {
                    status: 403,
                    message: 'You do not have permission to access this API endpoint.',
                    error: 'permission_denied',
                    data: null,
                },
            },
        };

        const { errorTitle, errorMessage } = parseApiError(err);

        expect(errorTitle).toBe('Access Denied');
        expect(errorMessage).toBe('You do not have permission to access this API endpoint.');
    });

    it('never shows the code in `error`', () => {
        const err = {
            response: { status: 400, data: { error: 'specific_reason', message: 'Specific reason' } },
        };
        expect(parseApiError(err).errorMessage).toBe('Specific reason');
    });

    it('falls back to a status-based message when the 403 has no body text', () => {
        const { errorTitle, errorMessage } = parseApiError({ response: { status: 403, data: {} } });
        expect(errorTitle).toBe('Access Denied');
        expect(errorMessage).toBe('You do not have permission to perform this action.');
    });

    it('names the lock holder on 409 page_locked (delete/publish backstop)', () => {
        const err = {
            response: {
                status: 409,
                data: {
                    status: 409,
                    error: 'page_locked',
                    data: { page_id: 12, held: true, mine: false, holder: { id: 4, name: 'Ada Lovelace' } },
                },
            },
        };
        const { errorTitle, errorMessage } = parseApiError(err);
        expect(errorTitle).toBe('Ada Lovelace is editing this page');
        expect(errorMessage).toContain('Ada Lovelace');
    });

    it('shows the refusal `data.detail` when `message` is only the reason phrase (400 bundle_version)', () => {
        const detail = 'Only bundles of version "3.0" can be imported. Export the bundle again with this version.';
        const err = {
            response: {
                status: 400,
                data: {
                    status: 400,
                    message: 'Bad Request',
                    error: 'bundle_version',
                    data: { code: 'bundle_version', expected: '3.0', received: '2.0', detail },
                },
            },
        };
        expect(parseApiError(err).errorMessage).toBe(detail);
    });

    it('keeps a real `message` over `data.detail`', () => {
        const err = {
            response: { status: 400, data: { error: 'x', message: 'Specific reason', data: { detail: 'Other' } } },
        };
        expect(parseApiError(err).errorMessage).toBe('Specific reason');
    });
});
