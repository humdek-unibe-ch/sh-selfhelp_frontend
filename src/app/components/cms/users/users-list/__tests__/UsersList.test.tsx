/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { UsersList } from '../UsersList';
import type { IUserBasic, IUsersListResponse } from '../../../../../../types/responses/admin/users.types';

const listMock = vi.fn();

vi.mock('../../../../../../api/admin/revision-history.api', () => ({
    AdminRevisionHistoryApi: { list: (...args: unknown[]) => listMock(...args) },
}));

const useUsersMock = vi.fn();

vi.mock('../../../../../../hooks/useUsers', () => ({
    useUsers: (...args: unknown[]) => useUsersMock(...args),
    useUsersStats: () => ({ data: undefined, isLoading: false, isError: false }),
    useBulkAddUsersToGroup: () => ({ mutate: vi.fn(), isPending: false }),
    useBulkRemoveUsersFromGroup: () => ({ mutate: vi.fn(), isPending: false }),
    useBulkSendActivation: () => ({ mutate: vi.fn(), isPending: false }),
    useBulkDeleteUsers: () => ({ mutate: vi.fn(), isPending: false }),
    useExportUsersCsv: () => ({ mutate: vi.fn(), isPending: false }),
    useImportUsersCsv: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('../../../../../../hooks/useGroups', () => ({
    useAllGroups: () => ({ data: { groups: [] }, isLoading: false }),
}));

vi.mock('../../../../../../hooks/useRoles', () => ({
    useAllRoles: () => ({ data: { roles: [] }, isLoading: false }),
}));

function baseUser(over: Partial<IUserBasic> = {}): IUserBasic {
    return {
        id: 42,
        email: 'tester@selfhelp.test',
        name: 'Test User',
        user_name: 'tester',
        last_login: null,
        status: 'active',
        blocked: false,
        is_system: false,
        receives_notifications: true,
        receives_emails: true,
        code: null,
        validation_code: null,
        groups: '',
        roles: '',
        user_activity: 0,
        user_type_code: 'user',
        user_type: 'User',
        ...over,
    };
}

const page = (users: IUserBasic[]): IUsersListResponse => ({
    users,
    pagination: {
        page: 1,
        pageSize: 20,
        totalCount: users.length,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
    },
});

function setup(users: IUserBasic[]) {
    useUsersMock.mockReturnValue({ data: page(users), isFetching: false, error: null, refetch: vi.fn() });
    renderWithProviders(
        <UsersList permissions={{ canRead: true, canUpdate: true, canDelete: true, canBlock: true }} />,
    );
}

describe('UsersList (test participants and entry points)', () => {
    beforeEach(() => {
        listMock.mockReset();
        listMock.mockResolvedValue({
            current_version: 1,
            total: 0,
            page: 1,
            page_size: 20,
            items: [],
        });
    });

    it('shows the Test badge and clock text for a test participant', async () => {
        setup([
            baseUser({
                is_test: true,
                test_clock_offset_seconds: 86_400 + 10_800,
            }),
        ]);
        expect(await screen.findByText('Test')).toBeInTheDocument();
        expect(screen.getByText(/Clock \+1 day 3 hours/)).toBeInTheDocument();
    });

    it('shows neither badge nor clock for a normal user', async () => {
        setup([baseUser()]);
        await screen.findByText('tester@selfhelp.test');
        expect(screen.queryByText('Test')).not.toBeInTheDocument();
        expect(screen.queryByText(/Clock \+/)).not.toBeInTheDocument();
    });

    it('links the Timeline action to the user timeline route', async () => {
        setup([baseUser({ id: 99 })]);
        const link = await screen.findByRole('link', { name: 'Timeline' });
        expect(link).toHaveAttribute('href', '/admin/users/99/timeline');
    });

    it('opens membership history for the user', async () => {
        const user = userEvent.setup();
        setup([baseUser({ id: 7, name: 'Ada Lovelace' })]);
        await screen.findByText('Ada Lovelace');
        await user.click(screen.getByRole('button', { name: 'Membership history' }));
        await waitFor(() => expect(listMock).toHaveBeenCalledWith('membership', 7, 1, 20));
        expect(screen.getByText(/History · groups and roles of Ada Lovelace/)).toBeInTheDocument();
    });
});