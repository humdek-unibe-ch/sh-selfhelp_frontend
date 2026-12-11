/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IActionBundle } from '../../../../../../shared';
import type { IActionDetails, IActionsListResponse } from '../../../../../../types/responses/admin/actions.types';
import type * as ExportImportUtils from '../../../../../../utils/export-import.utils';

const state = vi.hoisted(() => ({
    held: new Set<string>(),
    exportActions: vi.fn(),
    importActions: vi.fn(),
    download: vi.fn(),
}));

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));
vi.mock('../../../../../../api/admin/action.api', () => ({
    AdminActionApi: {
        getActions: async (): Promise<IActionsListResponse> => ({
            actions: [
                { id: 1, name: 'Welcome mail' } as IActionDetails,
                { id: 2, name: 'Reminder' } as IActionDetails,
            ],
            pagination: { page: 1, pageSize: 20, totalCount: 2, totalPages: 1, hasNext: false, hasPrevious: false },
        }),
        exportActions: (...args: unknown[]) => state.exportActions(...args),
        importActions: (...args: unknown[]) => state.importActions(...args),
    },
}));
vi.mock('../../../../../../utils/export-import.utils', async (importOriginal) => ({
    ...(await importOriginal<typeof ExportImportUtils>()),
    downloadJsonFile: (...args: unknown[]) => state.download(...args),
}));
vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: (name: string) => state.held.has(name) } }),
}));
vi.mock('../../action-state/useResumeActionFromList', () => ({
    useResumeActionFromList: () => ({ resume: vi.fn(), resumePending: false, overduePrompt: null, clearOverduePrompt: vi.fn() }),
}));
vi.mock('../../../../../../hooks/useData', () => ({ useDataTables: () => ({ data: { dataTables: [] } }) }));
vi.mock('../../../../../../hooks/useLookups', () => ({ useLookupsByType: () => [] }));
vi.mock('../../delete-action-modal/DeleteActionModal', () => ({ DeleteActionModal: () => null }));
vi.mock('../../action-form-modal/ActionFormModal', () => ({ ActionFormModal: () => null }));

import { ActionsPage } from '../ActionsPage';

const BUNDLE: IActionBundle = {
    format: 'selfhelp/action-bundle',
    version: '3.0',
    exported_at: '2026-12-10T10:00:00Z',
    core_version: '8.0.0',
    actions: [{ name: 'Welcome mail', trigger: 'finished', table: '@table:intake', config: {}, texts: {} }],
};

/** Mantine's FileInput labels a button; the file goes into its hidden input. */
function chooseFile(dialog: HTMLElement, file: File): void {
    const input = dialog.ownerDocument.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('no file input');
    fireEvent.change(input, { target: { files: [file] } });
}

function bundleFile(content: unknown): File {
    const text = JSON.stringify(content);
    const file = new File([text], 'actions.json', { type: 'application/json' });
    // jsdom's File has no text() in every version
    Object.defineProperty(file, 'text', { value: async () => text });
    return file;
}

describe('ActionsPage action bundles', () => {
    beforeEach(() => {
        state.held = new Set(['admin.action.read', 'admin.action.create']);
        state.exportActions.mockReset().mockResolvedValue(BUNDLE);
        state.importActions.mockReset();
        state.download.mockReset();
    });

    it('exports the selected actions as one bundle file', async () => {
        renderWithProviders(<ActionsPage />);
        await screen.findByText('Welcome mail');
        expect(screen.getByRole('button', { name: 'Export selected' })).toBeDisabled();

        fireEvent.click(screen.getByLabelText('Select Welcome mail'));
        fireEvent.click(screen.getByLabelText('Select Reminder'));
        fireEvent.click(screen.getByRole('button', { name: 'Export 2 selected' }));

        await waitFor(() => expect(state.exportActions).toHaveBeenCalledWith([1, 2]));
        await waitFor(() => expect(state.download).toHaveBeenCalledTimes(1));
        expect(state.download.mock.calls[0][0]).toEqual(BUNDLE);
        expect(String(state.download.mock.calls[0][1])).toMatch(/^actions_.*\.json$/);
    });

    it('shows Import only with admin.action.create', async () => {
        state.held = new Set(['admin.action.read']);
        renderWithProviders(<ActionsPage />);
        await screen.findByText('Welcome mail');

        expect(screen.queryByRole('button', { name: 'Import' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Export selected' })).toBeInTheDocument();
    });

    it('sends the bundle to the import and lists every problem of a refusal with its path', async () => {
        state.importActions.mockRejectedValue({
            response: {
                status: 400,
                data: {
                    error: 'bundle_reference',
                    message: 'The bundle names things this install does not have.',
                    data: {
                        code: 'bundle_reference',
                        errors: [
                            { path: 'actions[0].config.trigger.table', code: 'bundle_reference', message: '@table:qa_feedback does not exist' },
                            { path: 'actions[0].config.jobs[0].groups[0]', code: 'bundle_reference', message: 'No group "nurses" on this install.' },
                        ],
                        warnings: [{ path: 'actions[0].texts.subject', code: 'unknown_locale', message: 'Locale fr-CH is not on this install.' }],
                    },
                },
            },
        });
        renderWithProviders(<ActionsPage />);
        await screen.findByText('Welcome mail');

        fireEvent.click(screen.getByRole('button', { name: 'Import' }));
        const dialog = await screen.findByRole('dialog', { name: 'Import actions' });
        chooseFile(dialog, bundleFile(BUNDLE));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Import' }));

        await waitFor(() => expect(state.importActions).toHaveBeenCalledWith(BUNDLE));
        const problems = await within(dialog).findByTestId('bundle-problems');
        expect(within(problems).getByText(/2 problems, nothing was written/)).toBeInTheDocument();
        expect(within(problems).getByText('actions[0].config.trigger.table')).toBeInTheDocument();
        expect(within(problems).getByText('@table:qa_feedback does not exist')).toBeInTheDocument();
        expect(within(problems).getByText('No group "nurses" on this install.')).toBeInTheDocument();
        expect(within(problems).getByText('Locale fr-CH is not on this install.')).toBeInTheDocument();
    });

    it('names the created actions after an import', async () => {
        state.importActions.mockResolvedValue({ imported: 1, actions: [{ id: 12, name: 'Welcome mail' }], warnings: [] });
        renderWithProviders(<ActionsPage />);
        await screen.findByText('Welcome mail');

        fireEvent.click(screen.getByRole('button', { name: 'Import' }));
        const dialog = await screen.findByRole('dialog', { name: 'Import actions' });
        chooseFile(dialog, bundleFile(BUNDLE));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Import' }));

        expect(await within(dialog).findByText('1 action created')).toBeInTheDocument();
    });
});
