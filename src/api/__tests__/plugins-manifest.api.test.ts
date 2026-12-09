/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPluginsManifest } from '../plugins-manifest.api';

describe('fetchPluginsManifest', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
        fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('GETs /api/plugins/manifest with credentials and Accept by default', async () => {
        await fetchPluginsManifest();

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith('/api/plugins/manifest', {
            method: 'GET',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        });
    });

    it('prefixes a custom base URL', async () => {
        await fetchPluginsManifest('/custom-api');

        expect(fetchMock).toHaveBeenCalledWith('/custom-api/plugins/manifest', {
            method: 'GET',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        });
    });
});
