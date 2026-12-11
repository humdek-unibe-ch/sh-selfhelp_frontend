/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { openFilterCards } from '../../../../../../test-utils/openFilterCards';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IGroupsListParams, IGroupsListResponse } from '../../../../../../types/responses/admin/groups.types';
import { REACT_QUERY_CONFIG } from '../../../../../../config/react-query.config';

const state = vi.hoisted(() => ({
    held: new Set<string>(),
    listParams: {} as IGroupsListParams,
}));

const { notify } = vi.hoisted(() => ({ notify: vi.fn() }));

const getGroupsMock = vi.hoisted(() => vi.fn());
const restoreGroupMock = vi.hoisted(() => vi.fn());

vi.mock('@mantine/notifications', () => ({ notifications: { show: notify } }));

const liveGroup = {
    id: 1,
    name: 'Live Team',
    description: null,
    add_to_new_pages: false,
    requires_2fa: false,
    users_count: 2,
    acls: [],
    can_update: true,
    can_delete: true,
};

const deletedGroup = {
    ...liveGroup,
    id: 2,
    name: 'Old Team',
    deleted_at: '2026-11-20T10:00:00Z',
    can_update: false,
    can_delete: true,
};

const groupsResponse: IGroupsListResponse = {
    groups: [liveGroup, deletedGroup],
    pagination: { page: 1, pageSize: 20, totalCount: 2, totalPages: 1, hasNext: false, hasPrevious: false },
};

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: (name: string) => state.held.has(name) } }),
}));

vi.mock('../../../../../../api/admin/group.api', () => ({
    AdminGroupApi: {
        getGroups: (...args: unknown[]) => getGroupsMock(...args),
    },
}));

vi.mock('../../../../../../api/admin/restore.api', () => ({
    AdminRestoreApi: {
        group: (...args: unknown[]) => restoreGroupMock(...args),
    },
}));

vi.mock('../../../../../../api/admin/revision-history.api', () => ({
    AdminRevisionHistoryApi: {
        list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20, current_version: 1 }),
    },
}));

import { GroupsList } from '../GroupsList';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();

describe('GroupsList show deleted and restore (C3)', () => {
    beforeEach(() => openFilterCards('groups'));

    beforeEach(() => {
        notify.mockReset();
        state.held = new Set([
            'admin.access',
            'admin.group.read',
            'admin.group.update',
            'admin.group.delete',
            'admin.user.read',
        ]);
        state.listParams = {};
        getGroupsMock.mockReset();
        restoreGroupMock.mockReset();
        getGroupsMock.mockImplementation(async (params: IGroupsListParams = {}) => {
            state.listParams = params;
            const groups = params.deleted === 'include' ? groupsResponse.groups : [liveGroup];
            return { ...groupsResponse, groups };
        });
        restoreGroupMock.mockResolvedValue({ id: deletedGroup.id, name: deletedGroup.name });
    });

    it('shows the switch only to holders of admin.group.delete', async () => {
        state.held.delete('admin.group.delete');
        renderWithProviders(<GroupsList />);
        await screen.findByText('Live Team');
        expect(screen.queryByTestId('show-deleted-filter')).not.toBeInTheDocument();
        expect(state.listParams.deleted).toBeUndefined();
    });

    it('waits for Apply Filters before it sends deleted=include', async () => {
        const user = userEvent.setup();
        renderWithProviders(<GroupsList />);
        await screen.findByText('Live Team');
        await user.click(await screen.findByTestId('show-deleted-filter'));
        await user.click(await screen.findByText('Include deleted'));
        expect(state.listParams.deleted).toBeUndefined();
        // Show deleted is part of the filter draft (S21): the list changes on Apply Filters.
        await user.click(screen.getByRole('button', { name: 'Apply Filters' }));
        await waitFor(() => expect(state.listParams.deleted).toBe('include'));
        expect(await screen.findByText('Old Team')).toBeInTheDocument();
    });

    it('shows Deleted badge and Restore but no edit/delete on a marked row', async () => {
        const user = userEvent.setup();
        renderWithProviders(<GroupsList />);
        await screen.findByText('Live Team');
        await user.click(await screen.findByTestId('show-deleted-filter'));
        await user.click(await screen.findByText('Include deleted'));
        // Show deleted is part of the filter draft (S21): the list changes on Apply Filters.
        await user.click(screen.getByRole('button', { name: 'Apply Filters' }));
        await screen.findByText('Old Team');
        expect(screen.getByTestId('deleted-badge')).toBeInTheDocument();
        expect(screen.getByTestId('restore-button')).toBeInTheDocument();
        expect(screen.getAllByLabelText(/^Edit /)).toHaveLength(1);
        expect(screen.getAllByLabelText(/^More actions for /)).toHaveLength(1);
    });

    it('restores through AdminRestoreApi.group and invalidates the groups root', async () => {
        const user = userEvent.setup();
        const { queryClient } = renderWithProviders(<GroupsList />);
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        await screen.findByText('Live Team');
        await user.click(await screen.findByTestId('show-deleted-filter'));
        await user.click(await screen.findByText('Include deleted'));
        // Show deleted is part of the filter draft (S21): the list changes on Apply Filters.
        await user.click(screen.getByRole('button', { name: 'Apply Filters' }));
        await screen.findByText('Old Team');
        await user.click(screen.getByTestId('restore-button'));

        await waitFor(() => expect(restoreGroupMock).toHaveBeenCalledWith(deletedGroup.id));
        expect(invalidateSpy).toHaveBeenCalledWith(
            expect.objectContaining({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.GROUPS_ALL }),
        );
    });

    it('shows a name_taken toast when restore answers 409', async () => {
        const user = userEvent.setup();
        const axiosLike = {
            isAxiosError: true,
            response: {
                status: 409,
                data: {
                    status: 409,
                    error: 'name_taken',
                    data: { code: 'name_taken', kind: 'group', name: 'Team' },
                },
            },
        };
        restoreGroupMock.mockRejectedValueOnce(axiosLike);

        renderWithProviders(<GroupsList />);
        await screen.findByText('Live Team');
        await user.click(await screen.findByTestId('show-deleted-filter'));
        await user.click(await screen.findByText('Include deleted'));
        // Show deleted is part of the filter draft (S21): the list changes on Apply Filters.
        await user.click(screen.getByRole('button', { name: 'Apply Filters' }));
        await screen.findByText('Old Team');
        await user.click(screen.getByTestId('restore-button'));

        await waitFor(() => {
            expect(notify).toHaveBeenCalledWith(
                expect.objectContaining({
                    message: expect.stringMatching(/A live group "Team" already exists/),
                }),
            );
        });
    });

    it('opens history and calls AdminRevisionHistoryApi.list', async () => {
        const user = userEvent.setup();
        const { AdminRevisionHistoryApi } = await import('../../../../../../api/admin/revision-history.api');
        const listMock = vi.mocked(AdminRevisionHistoryApi.list);

        renderWithProviders(<GroupsList />);
        await screen.findByText('Live Team');
        await user.click(screen.getByLabelText(/^History of /));

        await waitFor(() => expect(listMock).toHaveBeenCalledWith('group', liveGroup.id, 1, 20));
        expect(await screen.findByText(`History · group ${liveGroup.name}`)).toBeInTheDocument();
    });
});