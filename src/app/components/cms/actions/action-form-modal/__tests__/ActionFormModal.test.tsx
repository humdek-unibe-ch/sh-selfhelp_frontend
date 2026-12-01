/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';

import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { AdminGroupApi } from '../../../../../../api/admin/group.api';

// Simulates the reported bug's trigger: the action-details query is ALREADY
// cached, so `useActionDetails` returns data synchronously on the modal's first
// render (as it does when reopening an action). With the old `prevDetails ===
// details` guard the populate never fired and the form stayed empty.
vi.mock('../../../../../../hooks/useActions', () => ({
    useCreateAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useActionDetails: () => ({
        data: {
            id: 5,
            name: 'My Action',
            action_trigger_type: { id: 2, lookup_value: 'finished' },
            data_table: { id: 3, name: 'dt', displayName: 'DT' },
            config: { blocks: [] },
        },
        isLoading: false,
    }),
}));

vi.mock('../../../../../../hooks/useLookups', () => ({
    useLookupsByType: () => [
        { id: 2, lookupValue: 'finished', lookupCode: 'finished' },
        { id: 9, lookupValue: 'Group joined', lookupCode: 'group_joined' },
    ],
}));

vi.mock('../../../../../../hooks/useInterpolationVariables', () => ({
    useInterpolationVariables: () => ({ data: {} }),
}));

vi.mock('../../../../../../api/admin/group.api', () => ({
    AdminGroupApi: { getAllGroups: vi.fn(async () => [{ id: 1, name: 'G1' }]) },
}));

vi.mock('../../../../../../hooks/useData', () => ({
    useDataTables: () => ({ data: { dataTables: [{ id: 3, name: 'dt', displayName: 'DT' }] } }),
}));

// The config builder pulls in Monaco + many hooks; stub it for this unit test.
vi.mock('../../action-config-builder/ActionConfigBuilder', () => ({
    ActionConfigBuilder: () => null,
}));

import { ActionFormModal } from '../ActionFormModal';

describe('ActionFormModal — edit population', () => {
    it('populates the form from already-cached action details on mount', () => {
        renderWithProviders(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);

        // The bug left this empty; the fix syncs from cached details on mount.
        expect(screen.getByLabelText(/Action name/i)).toHaveValue('My Action');
    });
});

// The Actions page keeps the create modal mounted all the time. It must not list the
// groups on every visit, and a caller who may not read groups must not get an
// unhandled rejection (the walk saw one on every visit of the page).
describe('ActionFormModal — group list for the pickers', () => {
    beforeEach(() => {
        vi.mocked(AdminGroupApi.getAllGroups).mockClear();
    });

    it('reads the groups while the editor is open, not while it is closed', async () => {
        const { rerender } = renderWithProviders(
            <ActionFormModal opened={false} mode="edit" actionId={5} onClose={() => undefined} />,
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(AdminGroupApi.getAllGroups).not.toHaveBeenCalled();

        rerender(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);
        await waitFor(() => expect(AdminGroupApi.getAllGroups).toHaveBeenCalledTimes(1));
    });

    it('opens without an unhandled rejection when the group read is refused', async () => {
        const unhandled: unknown[] = [];
        const onUnhandled = (reason: unknown) => {
            unhandled.push(reason);
        };
        process.on('unhandledRejection', onUnhandled);
        try {
            vi.mocked(AdminGroupApi.getAllGroups).mockRejectedValueOnce(
                new Error('You do not have permission to do this. It needs admin.group.read.'),
            );
            renderWithProviders(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);
            await waitFor(() => expect(AdminGroupApi.getAllGroups).toHaveBeenCalledTimes(1));
            // Node reports an unhandled rejection after the current tick.
            await new Promise((resolve) => setTimeout(resolve, 20));

            expect(unhandled).toEqual([]);
            expect(screen.getByLabelText(/Action name/i)).toHaveValue('My Action');
        } finally {
            process.off('unhandledRejection', onUnhandled);
        }
    });
});
