/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createTestQueryClient } from '../../test-utils/renderWithProviders';
import type { IAdminPage } from '../../types/responses/admin/admin.types';

const hoisted = vi.hoisted(() => ({
    getAdminPages: vi.fn(async (_params?: { deleted?: string }): Promise<IAdminPage[]> => []),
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

describe('useAdminPages configuration pages', () => {
    beforeEach(() => {
        hoisted.getAdminPages.mockClear();
        useAdminStore.setState({ showDeletedPages: false });
    });

    it('lists sh-mobile-config next to sh-mail-config when both are settings pages', async () => {
        // Same path AdminNavbar and NavigationSearch use: every page with
        // is_settings becomes a configurationPageLink (no keyword allow-list).
        hoisted.getAdminPages.mockResolvedValue([
            {
                id_pages: 10,
                keyword: 'home',
                url: '/',
                id_parent_page: null,
                is_headless: false,
                is_open_access: true,
                id_page_access_types: 1,
                id_page_types: 1,
                is_system: false,
                is_settings: false,
                crud: 15,
                menu_eligible: true,
                title: 'Home',
            },
            {
                id_pages: 94,
                keyword: 'sh-mail-config',
                url: '/sh-mail-config',
                id_parent_page: null,
                is_headless: true,
                is_open_access: false,
                id_page_access_types: 1,
                id_page_types: 7,
                is_system: false,
                is_settings: true,
                crud: 15,
                menu_eligible: true,
                title: 'Mail',
            },
            {
                id_pages: 95,
                keyword: 'sh-mobile-config',
                url: '/sh-mobile-config',
                id_parent_page: null,
                is_headless: true,
                is_open_access: false,
                id_page_access_types: 1,
                id_page_types: 8,
                is_system: false,
                is_settings: true,
                crud: 15,
                menu_eligible: true,
                title: 'Mobile app',
            },
        ]);

        const { result } = renderHook(() => useAdminPages(), { wrapper });

        await waitFor(() => expect(result.current.configurationPageLinks).toHaveLength(2));

        expect(result.current.configurationPageLinks.map((p) => p.keyword)).toEqual([
            'sh-mail-config',
            'sh-mobile-config',
        ]);
        expect(result.current.configurationPageLinks.find((p) => p.keyword === 'sh-mobile-config')).toMatchObject({
            label: 'sh-mobile-config',
            link: '/admin/pages/sh-mobile-config',
        });
    });
});