/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { openFilterCards } from '../../../../../../test-utils/openFilterCards';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { notifications } from '@mantine/notifications';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';
import type { IActionDetails, IActionsListResponse } from '../../../../../../types/responses/admin/actions.types';
import { ARMS_HIDDEN_TEXT } from '../../../../../../utils/api-error-texts';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();

const action = (overrides: Partial<IActionDetails> & Pick<IActionDetails, 'id' | 'name'>): IActionDetails => ({
    config: null,
    can_update: true,
    can_delete: true,
    ...overrides,
});

const state = vi.hoisted(() => ({
    actions: [] as IActionDetails[],
    held: new Set<string>(),
    listParams: {} as Record<string, unknown>,
    restoreImpl: vi.fn(),
    pauseImpl: vi.fn(),
    resumeHook: {
        mutateAsync: vi.fn(),
        isPending: false,
    },
}));

vi.mock('@mantine/notifications', () => ({
    notifications: { show: vi.fn() },
}));

vi.mock('../../../../../../hooks/useActions', () => ({
    useActions: (params: Record<string, unknown>) => {
        state.listParams = params;
        return {
            data: {
                actions: state.actions,
                pagination: {
                    page: 1,
                    pageSize: 20,
                    totalCount: state.actions.length,
                    totalPages: 1,
                    hasNext: false,
                    hasPrevious: false,
                },
            } satisfies IActionsListResponse,
            isFetching: false,
            refetch: vi.fn(),
        };
    },
    useDeleteAction: () => ({ mutateAsync: vi.fn(), isPending: false, reset: vi.fn() }),
    usePauseAction: () => ({ mutate: state.pauseImpl, isPending: false }),
    useRestoreAction: () => ({
        mutateAsync: async (id: number) => {
            try {
                return await state.restoreImpl(id);
            } catch (error) {
                const { describeApiError } = await import('../../../../../../utils/api-error-texts');
                notifications.show({
                    title: 'Could not restore the action',
                    message: describeApiError(error, 'The action could not be restored.'),
                    color: 'red',
                });
                throw error;
            }
        },
        isPending: false,
    }),
    useResumeAction: () => state.resumeHook,
    useDryRunAction: () => ({ mutateAsync: vi.fn(), isPending: false, reset: vi.fn() }),
    useActionCompare: () => ({ data: undefined, isLoading: false, isError: false }),
    useExportActions: () => ({ mutate: vi.fn(), isPending: false }),
    useImportActions: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({
        permissionChecker: { hasPermission: (name: string) => state.held.has(name) },
    }),
}));

vi.mock('../../../../../../hooks/useData', () => ({ useDataTables: () => ({ data: { dataTables: [] } }) }));
vi.mock('../../../../../../hooks/useLookups', () => ({ useLookupsByType: () => [] }));
vi.mock('../../../../../../hooks/useUsers', () => ({ useUsers: () => ({ data: { users: [] } }) }));
vi.mock('../../../../../../hooks/useRevisionHistory', () => ({
    useRevisionHistory: () => ({ data: { current_version: 3, items: [], total: 0 }, isLoading: false, isError: false }),
}));

vi.mock('../../delete-action-modal/DeleteActionModal', () => ({ DeleteActionModal: () => null }));
vi.mock('../../action-form-modal/ActionFormModal', () => ({ ActionFormModal: () => null }));
vi.mock('../../action-dry-run', () => ({ ActionDryRunModal: () => null }));
vi.mock('../../action-versions', () => ({ ActionVersionsModal: () => null }));
vi.mock('../../action-state/ActionOverdueResumeDialog', () => ({
    ActionOverdueResumeDialog: ({
        opened,
        overdueCount,
        onClose,
    }: {
        opened: boolean;
        overdueCount: number;
        onClose: () => void;
    }) =>
        opened ? (
            <div data-testid="overdue-host">
                <span>{overdueCount} overdue</span>
                <button type="button" onClick={onClose}>
                    dismiss overdue
                </button>
            </div>
        ) : null,
}));
vi.mock('../../action-state/useResumeActionFromList', async () => {
    const actual = await vi.importActual('../../action-state/useResumeActionFromList');
    return actual;
});

import { ActionsPage } from '../ActionsPage';
import { useResumeActionFromList } from '../../action-state/useResumeActionFromList';

describe('ActionsPage lifecycle', () => {
    beforeEach(() => openFilterCards('actions'));

    beforeEach(() => {
        vi.clearAllMocks();
        state.held = new Set([
            PERMISSIONS.ADMIN_ACTION_CREATE,
            PERMISSIONS.ADMIN_ACTION_UPDATE,
            PERMISSIONS.ADMIN_ACTION_DELETE,
            PERMISSIONS.ADMIN_ACTION_ARMS_READ,
        ]);
        state.actions = [
            action({
                id: 1,
                name: 'Live',
                trigger: 'finished',
                version: 2,
                paused_at: '2026-01-01T12:00:00.000Z',
                randomized: true,
                randomization_summary: 'Arm A / Arm B',
            }),
            action({ id: 2, name: 'Frozen', can_update: false, trigger: 'time' }),
            action({
                id: 3,
                name: 'Gone',
                deleted_at: '2026-01-02T08:00:00.000Z',
                trigger: 'group_joined',
            }),
        ];
        state.resumeHook.mutateAsync.mockRejectedValue({
            response: {
                status: 409,
                data: { error: 'overdue_decision_required', data: { overdue_count: 2 } },
            },
        });
    });

    it('shows status badges and gates New action on ADMIN_ACTION_CREATE', () => {
        state.held.delete(PERMISSIONS.ADMIN_ACTION_CREATE);
        renderWithProviders(<ActionsPage />);
        expect(screen.queryByRole('button', { name: 'New action' })).not.toBeInTheDocument();

        state.held.add(PERMISSIONS.ADMIN_ACTION_CREATE);
        renderWithProviders(<ActionsPage />);
        expect(screen.getByRole('button', { name: 'New action' })).toBeInTheDocument();
        expect(screen.getAllByText('Paused').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Randomized').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Deleted').length).toBeGreaterThan(0);
    });

    it('hides edit and pause when can_update is false', async () => {
        renderWithProviders(<ActionsPage />);
        const row = screen.getByText('Frozen').closest('tr');
        expect(row).toBeTruthy();
        expect(within(row!).queryByRole('button', { name: /^Edit / })).not.toBeInTheDocument();
        await userEvent.click(within(row!).getByRole('button', { name: 'More actions for Frozen' }));
        // jsdom has no layout, so the menu's popover may count its button as scrolled away and hide the menu:
        // look for the items whether shown or not.
        expect(await screen.findByRole('menuitem', { name: 'Dry run', hidden: true })).toBeInTheDocument();
        expect(screen.queryByRole('menuitem', { name: /Pause action|Resume action/, hidden: true })).not.toBeInTheDocument();
    });

    it('keeps view, edit and history inline and puts the rest in the menu, delete last', async () => {
        renderWithProviders(<ActionsPage />);
        const row = screen.getByText('Live').closest('tr')!;
        const inline = within(row).getAllByRole('button').map((b) => b.getAttribute('aria-label'));
        expect(inline).toEqual(['Trigger log of Live', 'Edit Live', 'Versions of Live', 'More actions for Live']);
        await userEvent.click(within(row).getByRole('button', { name: 'More actions for Live' }));
        const items = (await screen.findAllByRole('menuitem', { hidden: true })).map((item) => item.textContent);
        expect(items).toEqual(['Dry run', 'Resume action', 'Delete action']);
    });

    it('shows Show deleted only for delete holders and sends deleted=include', async () => {
        state.held.delete(PERMISSIONS.ADMIN_ACTION_DELETE);
        const { unmount } = renderWithProviders(<ActionsPage />);
        expect(screen.queryByTestId('show-deleted-filter')).not.toBeInTheDocument();
        unmount();

        state.held.add(PERMISSIONS.ADMIN_ACTION_DELETE);
        renderWithProviders(<ActionsPage />);
        await userEvent.click(await screen.findByTestId('show-deleted-filter'));
        await userEvent.click(await screen.findByText('Include deleted'));
        // Show deleted is part of the filter draft (S21): the list changes on Apply Filters.
        await userEvent.click(screen.getByRole('button', { name: 'Apply Filters' }));
        await waitFor(() => expect(state.listParams.deleted).toBe('include'));
    });

    it('restore on a marked row calls restoreAction once; name_taken toast uses server name', async () => {
        state.restoreImpl.mockRejectedValueOnce({
            response: {
                status: 409,
                data: { error: 'name_taken', data: { code: 'name_taken', kind: 'action', name: 'Taken' } },
            },
        });
        renderWithProviders(<ActionsPage />);
        const row = screen.getByText('Gone').closest('tr');
        await userEvent.click(within(row!).getByTestId('restore-button'));
        expect(state.restoreImpl).toHaveBeenCalledWith(3);
        await waitFor(() =>
            expect(notifications.show).toHaveBeenCalledWith(
                expect.objectContaining({
                    message: expect.stringContaining('A live action "Taken" already exists'),
                }),
            ),
        );
    });

    it('a blinded caller sees Hidden (randomized) and a disabled Edit', () => {
        state.held.delete(PERMISSIONS.ADMIN_ACTION_ARMS_READ);
        renderWithProviders(<ActionsPage />);
        const row = screen.getByText('Live').closest('tr');
        expect(within(row!).getByText(ARMS_HIDDEN_TEXT)).toBeInTheDocument();
        expect(within(row!).getByRole('button', { name: /^Edit / })).toBeDisabled();
    });

    it('with arms read, Edit is enabled for a randomized row', () => {
        renderWithProviders(<ActionsPage />);
        const row = screen.getByText('Live').closest('tr');
        expect(within(row!).getByRole('button', { name: /^Edit / })).toBeEnabled();
    });
});

describe('useResumeActionFromList', () => {
    it('opens overdue dialog on overdue_decision_required', async () => {
        const resumeMock = vi.fn().mockRejectedValue({
            response: {
                status: 409,
                data: { error: 'overdue_decision_required', data: { overdue_count: 2 } },
            },
        });
        state.resumeHook.mutateAsync = resumeMock;

        function Probe() {
            const { resume, overduePrompt } = useResumeActionFromList();
            return (
                <div>
                    <button type="button" onClick={() => void resume(9)}>
                        resume
                    </button>
                    {overduePrompt && <span data-testid="overdue-count">{overduePrompt.overdueCount}</span>}
                </div>
            );
        }

        renderWithProviders(<Probe />);
        await userEvent.click(screen.getByRole('button', { name: 'resume' }));
        expect(await screen.findByTestId('overdue-count')).toHaveTextContent('2');
    });
});