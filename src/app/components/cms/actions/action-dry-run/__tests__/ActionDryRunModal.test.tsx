/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { ITriggerOutcome } from '../../../../../../shared';

const mutateAsync = vi.fn();
const blinding = vi.hoisted(() => ({ blinded: false }));

const OUTCOME: ITriggerOutcome = {
    planned: true,
    blocks: [
        {
            index: 1,
            picked: false,
            reason: 'condition_false',
            inputs: { score: 3 },
            jobs: [
                {
                    index: 0,
                    recipient_user_id: 2,
                    job_ids: [],
                    preview: [{ type: 'email', subject: 'Hello participant' }],
                    reminders: [],
                },
            ],
        },
    ],
};

vi.mock('../../../../../../hooks/useActions', () => ({
    useDryRunAction: () => ({ mutateAsync, isPending: false, reset: vi.fn() }),
    // What the action's detail says: `403 arms_hidden` makes the caller blinded for it.
    useActionArmsBlinded: () => blinding.blinded,
}));

vi.mock('../../../../../../hooks/useUsers', () => ({
    useUsers: () => ({
        data: { users: [{ id: 9, email: 'anna@example.com', name: 'Anna' }] },
    }),
}));

import { ActionDryRunModal } from '../ActionDryRunModal';

describe('ActionDryRunModal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        blinding.blinded = false;
        mutateAsync.mockResolvedValue({ outcome: OUTCOME });
    });

    it('runs with user_id and shows outcome tree content', async () => {
        renderWithProviders(<ActionDryRunModal opened onClose={() => undefined} actionId={1} actionName="Test" />);
        expect(screen.getByTestId('dry-run-writes-nothing')).toBeInTheDocument();

        await userEvent.click(screen.getByTestId('dry-run-participant-select'));
        await userEvent.click(await screen.findByText('Anna (anna@example.com)'));
        await userEvent.click(screen.getByRole('button', { name: 'Run dry run' }));

        expect(mutateAsync).toHaveBeenCalledWith({ user_id: 9, record_ref: undefined });
        expect(await screen.findByTestId('outcome-block-reason-1')).toHaveTextContent(/condition was not met/i);
        expect(screen.getByTestId('outcome-preview-1-0-0')).toHaveTextContent('Hello participant');
        expect(screen.queryByTestId('outcome-hidden-note')).not.toBeInTheDocument();
    });

    it('sends record_ref when only record is set', async () => {
        renderWithProviders(<ActionDryRunModal opened onClose={() => undefined} actionId={2} actionName="Rec" />);
        await userEvent.type(screen.getByLabelText('Record ref'), 'record:8@v2');
        await userEvent.click(screen.getByRole('button', { name: 'Run dry run' }));
        expect(mutateAsync).toHaveBeenCalledWith({ user_id: undefined, record_ref: 'record:8@v2' });
    });

    it('refuses run with neither input', async () => {
        renderWithProviders(<ActionDryRunModal opened onClose={() => undefined} actionId={3} actionName="None" />);
        await userEvent.click(screen.getByRole('button', { name: 'Run dry run' }));
        expect(mutateAsync).not.toHaveBeenCalled();
        expect(screen.getByTestId('dry-run-validation-error')).toBeInTheDocument();
    });

    it('shows the neutral text when the caller is blinded for the action', async () => {
        blinding.blinded = true;
        mutateAsync.mockResolvedValue({ outcome: { planned: true, blocks: [] } });
        renderWithProviders(<ActionDryRunModal opened onClose={() => undefined} actionId={4} actionName="Rand" />);
        await userEvent.type(screen.getByLabelText('Record ref'), 'record:1@v1');
        await userEvent.click(screen.getByRole('button', { name: 'Run dry run' }));
        expect(await screen.findByTestId('outcome-hidden-note')).toHaveTextContent('Hidden (randomized)');
    });

    it('shows server text on 404', async () => {
        mutateAsync.mockRejectedValue({
            response: { status: 404, data: { error: 'not_found', message: 'You may not use this participant.' } },
        });
        renderWithProviders(<ActionDryRunModal opened onClose={() => undefined} actionId={5} actionName="Err" />);
        await userEvent.type(screen.getByLabelText('Record ref'), 'record:1@v1');
        await userEvent.click(screen.getByRole('button', { name: 'Run dry run' }));
        const alert = await screen.findByTestId('dry-run-inline-error');
        expect(within(alert).getByText('You may not use this participant.')).toBeInTheDocument();
    });
});
