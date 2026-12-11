/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../test-utils/msw/server';
import { apiEnvelope } from '../../test-utils/msw/createHandlers';
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import { getRequestLanguageId, setRequestLanguageId } from '../request-language';

/** The URLs the server received, in order. */
function recordRequests(): URL[] {
    const seen: URL[] = [];
    server.use(
        http.get('*/api/pages', ({ request }) => {
            seen.push(new URL(request.url));
            return HttpResponse.json(apiEnvelope([]));
        }),
        http.get('*/api/admin/pages', ({ request }) => {
            seen.push(new URL(request.url));
            return HttpResponse.json(apiEnvelope([]));
        }),
    );
    return seen;
}

describe('request language', () => {
    afterEach(() => setRequestLanguageId(null));

    it('adds language_id to visitor requests only', async () => {
        const seen = recordRequests();
        setRequestLanguageId(2);
        expect(getRequestLanguageId()).toBe(2);

        await permissionAwareApiClient.get(API_CONFIG.ENDPOINTS.PAGES_GET_ALL);
        await permissionAwareApiClient.get(API_CONFIG.ENDPOINTS.ADMIN_PAGES_GET_ALL);

        expect(seen[0].pathname).toBe('/api/pages');
        expect(seen[0].searchParams.get('language_id')).toBe('2');
        expect(seen[1].pathname).toBe('/api/admin/pages');
        expect(seen[1].searchParams.has('language_id')).toBe(false);
    });

    it('keeps a language_id the URL names and sends none while the language is unknown', async () => {
        const seen = recordRequests();
        setRequestLanguageId(2);
        await permissionAwareApiClient.get({ route: '/pages?language_id=4', permissions: [] });
        setRequestLanguageId(null);
        await permissionAwareApiClient.get(API_CONFIG.ENDPOINTS.PAGES_GET_ALL);

        expect(seen[0].searchParams.getAll('language_id')).toEqual(['4']);
        expect(seen[1].searchParams.has('language_id')).toBe(false);
    });

    it('keeps every pair of URLSearchParams and adds language_id to them', async () => {
        const seen = recordRequests();
        setRequestLanguageId(2);
        const params = new URLSearchParams('entries.q=a&entries.q=b&page_id=7');
        await permissionAwareApiClient.get(API_CONFIG.ENDPOINTS.PAGES_GET_ALL, { params });
        await permissionAwareApiClient.get(API_CONFIG.ENDPOINTS.PAGES_GET_ALL, { params: new URLSearchParams('language_id=4') });

        expect(seen[0].searchParams.getAll('entries.q')).toEqual(['a', 'b']);
        expect(seen[0].searchParams.get('page_id')).toBe('7');
        expect(seen[0].searchParams.get('language_id')).toBe('2');
        expect(seen[1].searchParams.getAll('language_id')).toEqual(['4']);
    });
});
