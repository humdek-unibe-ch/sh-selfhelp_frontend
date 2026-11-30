/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import type { ReactNode } from 'react';
import { useCleanUserData, USER_QUERY_KEYS } from '../useUsers';
import { AdminUserApi } from '../../api/admin/user.api';
import type { ICleanUserDataResult } from '../../types/responses/admin/users.types';

function wrapper(queryClient: QueryClient) {
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    };
}

/** Runs the mutation with a stubbed API response and returns the toast message. */
async function cleanWith(result: ICleanUserDataResult) {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.spyOn(AdminUserApi, 'cleanUserData').mockResolvedValue(result);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    const { result: hook } = renderHook(() => useCleanUserData(), {
        wrapper: wrapper(queryClient),
    });
    hook.current.mutate(7);
    await waitFor(() => expect(hook.current.isSuccess).toBe(true));

    const show = vi.mocked(notifications.show);
    const message = show.mock.calls.at(-1)?.[0]?.message;
    return { message, invalidate };
}

/** Example from 07-admin-users.md (clean user data response). */
const FULL_DOC_REMOVED: NonNullable<ICleanUserDataResult['removed']> = {
    scheduled_job_recipients: 2,
    scheduled_jobs: 3,
    scheduled_jobs_redacted: 2,
    scheduled_jobs_cancelled: 1,
    action_trigger_logs: 5,
    action_assignments: 1,
    attention_items: 0,
    data_revisions: 4,
    data_revision_changes: 11,
    data_revision_values: 8,
    data_revision_actor_links: 1,
    data_cells: 18,
    data_rows: 7,
    user_navigation_state: 1,
    transactions: 42,
    data_access_audits: 9,
    api_request_logs: 120,
    form_files: 5,
};

describe('useCleanUserData', () => {
    beforeEach(() => {
        vi.spyOn(notifications, 'show').mockImplementation(() => '');
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('reports erased, detached and redacted groups for the full doc example', async () => {
        const { message } = await cleanWith({ cleaned: true, removed: FULL_DOC_REMOVED });

        expect(message).toContain('Erased 7 data records');
        expect(message).toContain('18 data fields');
        expect(message).toContain('3 scheduled actions');
        expect(message).toContain('5 uploaded files');
        expect(message).toContain('Detached from the person but kept:');
        expect(message).toContain('42 activity entries');
        expect(message).toContain('9 access audit entries');
        expect(message).toContain(
            '2 messages about the person went to other recipients: kept with their text removed (1 was still queued and is cancelled)',
        );
        expect(message).toContain('The user account was kept');
    });

    it('uses singular wording for a single data record', async () => {
        const { message } = await cleanWith({ cleaned: true, removed: { data_rows: 1 } });
        expect(message).toBe('Erased 1 data record. The user account was kept.');
    });

    it('says plainly when every count is zero', async () => {
        const allZero = Object.fromEntries(
            Object.keys(FULL_DOC_REMOVED).map((key) => [key, 0]),
        ) as NonNullable<ICleanUserDataResult['removed']>;
        const { message } = await cleanWith({ cleaned: true, removed: allZero });
        expect(message).toBe('This user had no data to remove. The account is unchanged.');
    });

    it('reports uploaded files in the erased group and audits in the detached group', async () => {
        const { message } = await cleanWith({
            cleaned: true,
            removed: {
                data_rows: 2,
                form_files: 5,
                api_request_logs: 1,
                data_access_audits: 9,
            },
        });

        expect(message).toContain('5 uploaded files');
        expect(message).toContain('1 request log entry');
        expect(message).toContain('9 access audit entries');
        expect(message).toContain('Detached from the person but kept');
    });

    it('counts a single erased upload in the singular', async () => {
        const { message } = await cleanWith({ cleaned: true, removed: { form_files: 1 } });
        expect(message).toContain('1 uploaded file.');
    });

    it('says plainly when there was nothing to remove, rather than a bare success', async () => {
        const { message } = await cleanWith({ cleaned: true, removed: {} });
        expect(message).toBe('This user had no data to remove. The account is unchanged.');
    });

    it('omits zero counts instead of reporting "0 data records"', async () => {
        const { message } = await cleanWith({
            cleaned: true,
            removed: { transactions: 1, data_rows: 0 },
        });

        expect(message).toContain('1 activity entry');
        expect(message).not.toContain('data record');
    });

    it('degrades to the empty summary when the body carries no counts', async () => {
        const { message } = await cleanWith({ cleaned: true });
        expect(message).toBe('This user had no data to remove. The account is unchanged.');
    });

    it('refetches the users list and the cleaned user so the Activity column drops', async () => {
        const { invalidate } = await cleanWith({ cleaned: true, removed: { transactions: 5 } });

        expect(invalidate).toHaveBeenCalledWith({ queryKey: USER_QUERY_KEYS.lists() });
        expect(invalidate).toHaveBeenCalledWith({ queryKey: USER_QUERY_KEYS.detail(7) });
    });
});