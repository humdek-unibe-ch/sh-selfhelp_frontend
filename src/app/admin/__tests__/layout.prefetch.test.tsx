/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createTestQueryClient } from '../../../test-utils/renderWithProviders';

const hoisted = vi.hoisted(() => ({
    client: null as ReturnType<typeof createTestQueryClient> | null,
    getAdminPages: vi.fn(async () => []),
}));

vi.mock('../../_lib/admin-guard', () => ({ requireAdminAccessSSR: async () => [] }));
vi.mock('../../_lib/server-fetch', () => ({
    getAdminPagesSSR: async () => ({
        data: [{ id_pages: 7, keyword: 'home', id_parent_page: null, id_page_types: 3, is_system: false, crud: 15 }],
    }),
    getSystemLookupsSSR: async () => ({ data: [] }),
    unwrapSsrList: (raw: { data: unknown[] }) => raw.data,
}));
vi.mock('../../../providers/query-client', () => ({ getQueryClient: () => hoisted.client }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true, user: { id: 1 } }) }));
vi.mock('../../../api/admin', () => ({ AdminApi: { getAdminPages: () => hoisted.getAdminPages() } }));

import AdminRouteLayout from '../layout';
import { useAdminPages } from '../../../hooks/useAdminPages';

describe('admin menu after a reload', () => {
    it('shows the page list the admin layout prefetched on the server, without fetching it again', async () => {
        const client = createTestQueryClient();
        hoisted.client = client;

        await AdminRouteLayout({ children: null });

        const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
        const { result } = renderHook(() => useAdminPages(), { wrapper });

        expect(result.current.isLoading).toBe(false);
        expect(result.current.pages.map((page) => page.keyword)).toEqual(['home']);
        expect(hoisted.getAdminPages).not.toHaveBeenCalled();
    });
});
