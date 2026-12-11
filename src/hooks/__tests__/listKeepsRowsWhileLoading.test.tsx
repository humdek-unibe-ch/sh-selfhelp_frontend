/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, type Mock } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { getGroups, getRoles, getAll, getScheduledJobs, getAuditLogs, getUsers, getAssets } = vi.hoisted(() => ({
    getGroups: vi.fn(),
    getRoles: vi.fn(),
    getAll: vi.fn(),
    getScheduledJobs: vi.fn(),
    getAuditLogs: vi.fn(),
    getUsers: vi.fn(),
    getAssets: vi.fn(),
}));

vi.mock('../../api/admin/group.api', () => ({ AdminGroupApi: { getGroups } }));
vi.mock('../../api/admin/role.api', () => ({ AdminRoleApi: { getRoles } }));
vi.mock('../../api/admin/registration-codes.api', () => ({ AdminRegistrationCodesApi: { getAll } }));
vi.mock('../../api/admin/scheduled-jobs.api', () => ({ AdminScheduledJobsApi: { getScheduledJobs } }));
vi.mock('../../api/admin/data-access.api', () => ({ AdminDataAccessApi: { getAuditLogs } }));
vi.mock('../../api/admin/user.api', () => ({ AdminUserApi: { getUsers } }));
vi.mock('../../api/admin/asset.api', () => ({ AdminAssetApi: { getAssets } }));

import { useGroups } from '../useGroups';
import { useRoles } from '../useRoles';
import { useRegistrationCodes } from '../useRegistrationCodes';
import { useScheduledJobs } from '../useScheduledJobs';
import { useAuditLogs } from '../useAuditLogs';
import { useUsers } from '../useUsers';
import { useAssets } from '../useAssets';
import { REACT_QUERY_CONFIG } from '../../config/react-query.config';

/**
 * DESIGN.md Loading: on a reload (Apply Filters, a new page) the current rows stay on screen until the new ones
 * arrive; skeleton rows are only for the first load. A list screen draws its skeleton while `data` is undefined,
 * so its list query must keep the previous result while the next filter loads. Pickers and the member modal
 * share useUsers and useAssets; they must not show another filter's rows, so there it is opt-in.
 */
function wrapper({ children }: { children: ReactNode }) {
    const client = new QueryClient({ defaultOptions: REACT_QUERY_CONFIG.DEFAULT_OPTIONS });
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** The first filter answers at once; the second one never answers, so the test sees the loading moment. */
function answerFirstOnly(api: Mock) {
    api.mockReset();
    api.mockResolvedValueOnce({ first: true }).mockReturnValueOnce(new Promise(() => undefined));
}

type TUse = (filter: string) => { data: unknown; isFetching: boolean };

const LISTS: Array<{ name: string; api: Mock; use: TUse }> = [
    { name: 'Groups', api: getGroups, use: (search) => useGroups({ search }) },
    { name: 'Roles', api: getRoles, use: (search) => useRoles({ search }) },
    { name: 'Registration Codes', api: getAll, use: (search) => useRegistrationCodes({ search }) },
    { name: 'Scheduled Jobs', api: getScheduledJobs, use: (search) => useScheduledJobs({ search }) },
    { name: 'Users', api: getUsers, use: (search) => useUsers({ search }, { keepPrevious: true }) },
    { name: 'Assets', api: getAssets, use: (search) => useAssets({ search }, { keepPrevious: true }) },
];

describe('admin list queries keep their rows while a filter change loads', () => {
    it.each(LISTS)('$name keeps the previous result until the new one arrives', async ({ api, use }) => {
        answerFirstOnly(api);
        const { result, rerender } = renderHook(({ filter }) => use(filter), { wrapper, initialProps: { filter: 'a' } });
        await waitFor(() => expect(result.current.data).toEqual({ first: true }));

        rerender({ filter: 'b' });

        await waitFor(() => expect(result.current.isFetching).toBe(true));
        expect(result.current.data).toEqual({ first: true });
    });

    it('Audit Logs keeps the previous rows until the new ones arrive', async () => {
        getAuditLogs.mockReset();
        getAuditLogs
            .mockResolvedValueOnce({ data: [{ id: 1 }], total: 1, page: 1, pageSize: 20, totalPages: 1 })
            .mockReturnValueOnce(new Promise(() => undefined));
        const { result, rerender } = renderHook(({ page }) => useAuditLogs({ page }), { wrapper, initialProps: { page: 1 } });
        await waitFor(() => expect(result.current.data?.logs).toEqual([{ id: 1 }]));

        rerender({ page: 2 });

        await waitFor(() => expect(result.current.isFetching).toBe(true));
        expect(result.current.data?.logs).toEqual([{ id: 1 }]);
    });

    it.each([
        { name: 'useUsers', api: getUsers, use: ((search) => useUsers({ search })) as TUse },
        { name: 'useAssets', api: getAssets, use: ((search) => useAssets({ search })) as TUse },
    ])('$name without keepPrevious drops the old rows (pickers, member modal, folder pages)', async ({ api, use }) => {
        answerFirstOnly(api);
        const { result, rerender } = renderHook(({ filter }) => use(filter), { wrapper, initialProps: { filter: 'a' } });
        await waitFor(() => expect(result.current.data).toEqual({ first: true }));

        rerender({ filter: 'b' });

        await waitFor(() => expect(result.current.isFetching).toBe(true));
        expect(result.current.data).toBeUndefined();
    });
});
