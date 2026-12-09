/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../base.api', () => ({
    permissionAwareApiClient: {},
}));

import { AuthApi } from '../auth.api';

describe('AuthApi.probeUserDataSession', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
        fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('GETs /api/auth/user-data with credentials, Accept, X-Client-Type and no-store', async () => {
        await AuthApi.probeUserDataSession();

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith('/api/auth/user-data', {
            method: 'GET',
            credentials: 'include',
            headers: {
                Accept: 'application/json',
                'X-Client-Type': 'web',
            },
            cache: 'no-store',
        });
    });
});
