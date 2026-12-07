/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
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

function page(overrides: Partial<IAdminPage> & Pick<IAdminPage, 'id_pages' | 'keyword'>): IAdminPage {
    return {
        url: `/${overrides.keyword}`,
        id_parent_page: null,
        is_headless: false,
        is_open_access: false,
        id_page_access_types: 1,
        id_page_types: 99,
        is_system: false,
        is_settings: false,
        crud: 15,
        menu_eligible: true,
        title: overrides.keyword,
        ...overrides,
    };
}

describe('useAdminPages kinds (is_settings / is_system)', () => {
    beforeEach(() => {
        hoisted.getAdminPages.mockClear();
        useAdminStore.setState({ showDeletedPages: false });
    });

    it('groups by server flags, not by id_page_types numbers', async () => {
        // Settings page with a low type id, content page with a high one:
        // only is_settings / is_system decide the buckets.
        hoisted.getAdminPages.mockResolvedValue([
            page({
                id_pages: 1,
                keyword: 'sh-mail-config',
                id_page_types: 1,
                is_settings: true,
                is_system: false,
                is_headless: true,
            }),
            page({
                id_pages: 2,
                keyword: 'login',
                id_page_types: 2,
                is_settings: false,
                is_system: true,
            }),
            page({
                id_pages: 3,
                keyword: 'home',
                id_page_types: 50,
                is_settings: false,
                is_system: false,
            }),
            page({
                id_pages: 4,
                keyword: 'sh-cms-preferences',
                id_page_types: 1,
                is_settings: true,
                is_system: false,
                is_headless: true,
            }),
            page({
                id_pages: 5,
                keyword: 'missing',
                id_page_types: 99,
                is_settings: false,
                is_system: true,
            }),
        ]);

        const { result } = renderHook(() => useAdminPages(), { wrapper });

        await waitFor(() => expect(result.current.configurationPages).toHaveLength(2));

        expect(result.current.configurationPages.map((p) => p.keyword).sort()).toEqual([
            'sh-cms-preferences',
            'sh-mail-config',
        ]);
        expect(result.current.configurationPageLinks.map((p) => p.keyword)).toEqual([
            'sh-cms-preferences',
            'sh-mail-config',
        ]);
        expect(result.current.systemPages.map((p) => p.keyword).sort()).toEqual(['login', 'missing']);
        expect(result.current.regularPages.map((p) => p.keyword)).toEqual(['home']);
        expect(result.current.hierarchicalPages.map((p) => p.keyword)).toEqual(['home']);
    });
});
