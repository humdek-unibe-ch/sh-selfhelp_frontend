/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createTestQueryClient } from '../../test-utils/renderWithProviders';

const hoisted = vi.hoisted(() => ({
    getAdminPages: vi.fn(async (_params?: { deleted?: string }) => []),
}));

vi.mock('../useAuth', () => ({
    useAuth: () => ({ isAuthenticated: true, user: { id: 1 } }),
}));

vi.mock('../../api/admin', () => ({
    AdminApi: {
        getAdminPages: (params?: { deleted?: string }) => hoisted.getAdminPages(params),
    },
}));

import { useAdminPages } from '../useAdminPages';
import { useAdminStore } from '../../app/store/admin.store';

function wrapper({ children }: { children: ReactNode }) {
    const client = createTestQueryClient();
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useAdminPages deleted filter', () => {
    beforeEach(() => {
        hoisted.getAdminPages.mockClear();
        hoisted.getAdminPages.mockResolvedValue([]);
        useAdminStore.setState({ showDeletedPages: false });
    });

    it('requests deleted=include when Show deleted is on', async () => {
        renderHook(() => useAdminPages(), { wrapper });

        await waitFor(() => expect(hoisted.getAdminPages).toHaveBeenCalledWith({}));
        act(() => {
            useAdminStore.getState().setShowDeletedPages(true);
        });

        await waitFor(() =>
            expect(hoisted.getAdminPages).toHaveBeenCalledWith({ deleted: 'include' }),
        );
    });
});