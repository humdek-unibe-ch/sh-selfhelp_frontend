/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { openFilterCards } from '../../../../../../test-utils/openFilterCards';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IRolesListParams, IRolesListResponse } from '../../../../../../types/responses/admin/roles.types';

const state = vi.hoisted(() => ({
    held: new Set<string>(),
    listParams: {} as IRolesListParams,
}));

const getRolesMock = vi.hoisted(() => vi.fn());
const restoreRoleMock = vi.hoisted(() => vi.fn());

const liveRole = {
    id: 3,
    name: 'Editor',
    description: null,
    is_superuser: false,
    permissions: [],
    users_count: 0,
    permissions_count: 1,
    can_update: true,
    can_delete: true,
    fully_held: true,
};

const deletedRole = {
    ...liveRole,
    id: 4,
    name: 'Retired',
    deleted_at: '2026-11-20T12:00:00Z',
    can_update: false,
    can_delete: true,
};

const rolesResponse: IRolesListResponse = {
    roles: [liveRole, deletedRole],
    pagination: { page: 1, pageSize: 20, totalCount: 2, totalPages: 1, hasNext: false, hasPrevious: false },
};

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: (name: string) => state.held.has(name) } }),
}));

vi.mock('../../../../../../hooks/usePluginResourceTypes', () => ({
    usePluginResourceTypes: () => ({ data: [] }),
}));

vi.mock('../../../../../../api/admin/role.api', () => ({
    AdminRoleApi: {
        getRoles: (...args: unknown[]) => getRolesMock(...args),
    },
}));

vi.mock('../../../../../../api/admin/restore.api', () => ({
    AdminRestoreApi: {
        role: (...args: unknown[]) => restoreRoleMock(...args),
    },
}));

vi.mock('../../../../../../api/admin/revision-history.api', () => ({
    AdminRevisionHistoryApi: {
        list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20, current_version: 1 }),
    },
}));

import { RolesList } from '../RolesList';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();

describe('RolesList show deleted and restore (C3)', () => {
    beforeEach(() => openFilterCards('roles'));

    beforeEach(() => {
        state.held = new Set(['admin.access', 'admin.role.read', 'admin.role.delete', 'admin.role.update']);
        state.listParams = {};
        getRolesMock.mockReset();
        restoreRoleMock.mockReset();
        getRolesMock.mockImplementation(async (params: IRolesListParams = {}) => {
            state.listParams = params;
            const roles = params.deleted === 'include' ? rolesResponse.roles : [liveRole];
            return { ...rolesResponse, roles };
        });
        restoreRoleMock.mockResolvedValue({ id: deletedRole.id, name: deletedRole.name });
    });

    it('shows the switch only to holders of admin.role.delete', async () => {
        state.held.delete('admin.role.delete');
        renderWithProviders(<RolesList />);
        await screen.findByText('Editor');
        expect(screen.queryByTestId('show-deleted-filter')).not.toBeInTheDocument();
        expect(state.listParams.deleted).toBeUndefined();
    });

    it('calls AdminRestoreApi.role when Restore is clicked', async () => {
        const user = userEvent.setup();
        renderWithProviders(<RolesList />);
        await screen.findByText('Editor');
        await user.click(await screen.findByTestId('show-deleted-filter'));
        await user.click(await screen.findByText('Include deleted'));
        // Show deleted is part of the filter draft (S21): the list changes on Apply Filters.
        await user.click(screen.getByRole('button', { name: 'Apply Filters' }));
        await screen.findByText('Retired');
        await user.click(screen.getByTestId('restore-button'));
        await waitFor(() => expect(restoreRoleMock).toHaveBeenCalledWith(deletedRole.id));
    });
});