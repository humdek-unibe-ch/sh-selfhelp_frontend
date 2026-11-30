/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { RevisionHistoryModal } from '../RevisionHistoryModal';
import { ARMS_HIDDEN_EXPLANATION } from '../../../../../utils/api-error-texts';

const listMock = vi.fn();

vi.mock('../../../../../api/admin/revision-history.api', () => ({
    AdminRevisionHistoryApi: { list: (...args: unknown[]) => listMock(...args) },
}));

function header(version: number, overrides: Record<string, unknown> = {}) {
    return {
        version,
        created_at: '2026-11-20T10:00:00Z',
        operation: 'update',
        source: 'admin',
        actor_kind: 'user',
        actor: { id: 1, name: 'Ada' },
        impersonated_by: null,
        job_id: null,
        restored_from_version: null,
        changed_fields: 2,
        is_checkpoint: false,
        ...overrides,
    };
}

describe('RevisionHistoryModal (P6 history screens, contract C2)', () => {
    beforeEach(() => {
        listMock.mockReset();
    });

    it('lists the revisions of a group with who changed it, "on behalf by" and the current badge', async () => {
        listMock.mockResolvedValue({
            current_version: 3,
            total: 3,
            page: 1,
            page_size: 20,
            items: [
                header(3, { label: 'Renamed to Study team' }),
                header(2, { actor_kind: 'on_behalf', actor: { id: 8, name: 'Bob' }, source: 'form' }),
                header(1, { operation: 'create', actor_kind: 'system', actor: null, source: 'system' }),
            ],
        });

        renderWithProviders(
            <RevisionHistoryModal opened onClose={() => undefined} kind="group" itemId={7} title="History · group Study team" />,
        );

        const rows = await screen.findAllByTestId('revision-row');
        expect(rows).toHaveLength(3);
        expect(listMock).toHaveBeenCalledWith('group', 7, 1, 20);
        expect(within(rows[0]).getByText('current')).toBeInTheDocument();
        expect(within(rows[0]).getByText('Updated by Ada via administration')).toBeInTheDocument();
        expect(within(rows[0]).getByTestId('revision-label')).toHaveTextContent('Renamed to Study team');
        expect(within(rows[1]).getByText('Updated on behalf by Bob via form')).toBeInTheDocument();
        expect(within(rows[2]).getByText('Created by the system via system')).toBeInTheDocument();
        expect(screen.getByText(/Current version 3 · 3 revisions/)).toBeInTheDocument();
    });

    it('says why a randomized action shows no history to a blinded caller (403 arms_hidden)', async () => {
        listMock.mockRejectedValue({
            response: { status: 403, data: { status: 403, message: 'Forbidden', error: 'arms_hidden', data: { code: 'arms_hidden' } } },
        });

        renderWithProviders(
            <RevisionHistoryModal opened onClose={() => undefined} kind="action" itemId={4} title="History · action Reminder" />,
        );

        await waitFor(() => expect(screen.getByTestId('revision-history-error')).toHaveTextContent(ARMS_HIDDEN_EXPLANATION));
        expect(screen.queryByTestId('revision-row')).not.toBeInTheDocument();
    });

    it('reads the next page from the server when the person pages', async () => {
        listMock.mockResolvedValue({
            current_version: 45,
            total: 45,
            page: 1,
            page_size: 20,
            items: [header(45)],
        });

        renderWithProviders(
            <RevisionHistoryModal opened onClose={() => undefined} kind="role" itemId={2} title="History · role Editor" />,
        );

        await screen.findByTestId('revision-row');
        expect(screen.getByRole('button', { name: '3' })).toBeInTheDocument();
    });
});
