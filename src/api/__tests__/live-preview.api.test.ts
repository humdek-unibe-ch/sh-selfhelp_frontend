/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMobilePreviewVersion, warmEditorRoute } from '../live-preview.api';

describe('live-preview.api', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
        fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('fetchMobilePreviewVersion probes origin/version.json with cache no-store', async () => {
        await fetchMobilePreviewVersion('https://preview.example');

        expect(fetchMock).toHaveBeenCalledWith('https://preview.example/version.json', {
            cache: 'no-store',
        });
    });

    it('warmEditorRoute GETs the editor href with same-origin credentials and signal', async () => {
        const controller = new AbortController();
        await warmEditorRoute('/admin/pages/home', { signal: controller.signal });

        expect(fetchMock).toHaveBeenCalledWith('/admin/pages/home', {
            signal: controller.signal,
            credentials: 'same-origin',
        });
    });
});
