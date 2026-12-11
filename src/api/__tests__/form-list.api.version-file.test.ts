/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';

vi.mock('../base.api', () => ({
    permissionAwareApiClient: { get: vi.fn() },
}));

import { FormListApi } from '../frontend/form-list.api';

function query(href: string): URLSearchParams {
    return new URLSearchParams(href.slice(href.indexOf('?') + 1));
}

/**
 * The download link of a file an earlier version held. A file stored without a
 * language is the answer when the link names no file language.
 */
describe('FormListApi.versionFileHref', () => {
    it('names no file language when none is given: the file without a language', () => {
        const params = query(FormListApi.versionFileHref(5, 7, 2, 'photo', 11));

        expect(params.has('file_language')).toBe(false);
        expect(params.get('page_id')).toBe('11');
        expect(params.get('index')).toBe('0');
    });

    it('keeps an explicit file language', () => {
        const params = query(FormListApi.versionFileHref(5, 7, 2, 'photo', 11, { fileLanguage: 3, index: 1 }));

        expect(params.get('file_language')).toBe('3');
        expect(params.get('index')).toBe('1');
    });
});
