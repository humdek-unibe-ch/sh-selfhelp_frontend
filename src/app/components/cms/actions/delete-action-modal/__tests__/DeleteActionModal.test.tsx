/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const mutateAsync = vi.fn();

vi.mock('../../../../../../hooks/useActions', () => ({
    useDeleteAction: () => ({ mutateAsync, isPending: false, reset: vi.fn() }),
}));

import { DeleteActionModal } from '../DeleteActionModal';

describe('DeleteActionModal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const confirmDelete = async (name: string) => {
        await userEvent.type(screen.getByTestId('delete-action-confirm-name'), name);
        await userEvent.click(screen.getByTestId('delete-action-confirm-button'));
    };

    it('opens queued dialog and resends delete with cancel', async () => {
        const onClose = vi.fn();
        mutateAsync
            .mockRejectedValueOnce({
                response: {
                    status: 409,
                    data: {
                        error: 'queued_jobs_decision_required',
                        data: { code: 'queued_jobs_decision_required', queued_count: 3 },
                    },
                },
            })
            .mockResolvedValueOnce({});

        renderWithProviders(<DeleteActionModal opened onClose={onClose} actionId={5} actionName="Reminder" />);

        await confirmDelete('Reminder');
        expect(await screen.findByText(/3 queued jobs are planned/)).toBeInTheDocument();
        expect(screen.queryByLabelText(/Apply the new texts/)).not.toBeInTheDocument();

        await userEvent.click(screen.getByLabelText(/Cancel them/));
        await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

        expect(mutateAsync).toHaveBeenCalledTimes(2);
        expect(mutateAsync).toHaveBeenLastCalledWith({ actionId: 5, queuedJobs: 'cancel' });
        expect(onClose).toHaveBeenCalled();
    });

    it('Back on queued dialog sends nothing further', async () => {
        const onClose = vi.fn();
        mutateAsync.mockRejectedValueOnce({
            response: {
                status: 409,
                data: {
                    error: 'queued_jobs_decision_required',
                    data: { code: 'queued_jobs_decision_required', queued_count: 3 },
                },
            },
        });

        renderWithProviders(<DeleteActionModal opened onClose={onClose} actionId={6} actionName="Other" />);
        await confirmDelete('Other');
        expect(await screen.findByText(/3 queued jobs are planned/)).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Back' }));
        expect(mutateAsync).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();
    });

    it('offers one Cancel button, not a second one in a footer', () => {
        renderWithProviders(<DeleteActionModal opened onClose={() => undefined} actionId={1} actionName="X" />);
        expect(screen.getAllByRole('button', { name: 'Cancel' })).toHaveLength(1);
    });

    it('says the action can be restored', () => {
        renderWithProviders(<DeleteActionModal opened onClose={() => undefined} actionId={1} actionName="X" />);
        expect(screen.getByText(/can be restored later with "Show deleted"/)).toBeInTheDocument();
    });
});