/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const mutateAsync = vi.fn();

vi.mock('../../../../../../hooks/useActions', () => ({
    useCreateAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateAction: () => ({ mutateAsync, isPending: false }),
    useActionDetails: () => ({
        data: {
            id: 5,
            name: 'My Action',
            action_trigger_type: { id: 2, lookup_code: 'finished' },
            data_table: { id: 3, name: 'dt', displayName: 'DT' },
            config: {
                blocks: [{
                    jobs: [{
                        job_name: 'J',
                        job_type: 'add_group',
                        schedule_time: { job_schedule_types: 'immediately' },
                        job_add_remove_groups: ['1'],
                    }],
                }],
            },
        },
        isLoading: false,
        isError: false,
        error: null,
    }),
}));

vi.mock('../../../../../../hooks/useLookups', () => ({
    useLookupsByType: () => [{ id: 2, lookupValue: 'finished', lookupCode: 'finished' }],
}));

vi.mock('../../../../../../hooks/useData', () => ({
    useDataTables: () => ({ data: { dataTables: [{ id: 3, name: 'dt', displayName: 'DT' }] } }),
}));

vi.mock('../../../../../../hooks/useInterpolationVariables', () => ({
    useInterpolationVariables: () => ({ data: {} }),
}));

vi.mock('../../../../../../api/admin/group.api', () => ({
    AdminGroupApi: { getAllGroups: vi.fn(async () => []) },
}));

vi.mock('../../action-config-builder/ActionConfigBuilder', () => ({
    ActionConfigBuilder: () => null,
}));

import { ActionFormModal } from '../ActionFormModal';

function refusal(status: number, error: string, data?: Record<string, unknown>) {
    const err = {
        response: { status, data: { status, error, data } },
    };
    return Promise.reject(err);
}

describe('ActionFormModal save questions', () => {
    beforeEach(() => {
        mutateAsync.mockReset();
    });

    it('opens arm lock then queued jobs and resends with both answers', async () => {
        mutateAsync
            .mockImplementationOnce(() => refusal(409, 'randomization_locked', { assigned_count: 3 }))
            .mockImplementationOnce(() => refusal(409, 'queued_jobs_decision_required', { queued_count: 2, apply_text_possible: true }))
            .mockImplementationOnce(async () => ({}));

        const user = userEvent.setup();
        renderWithProviders(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);

        await user.click(screen.getAllByRole('button', { name: /^Save$/i })[0]);
        expect(await screen.findByTestId('arm-lock-dialog')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Confirm the change/i }));

        await waitFor(() => expect(screen.getByTestId('decision-dialog')).toBeInTheDocument());
        await user.click(screen.getByLabelText(/Keep them/i));
        const decisionSave = screen.getAllByRole('button', { name: /^Save$/i });
        await user.click(decisionSave[decisionSave.length - 1]);

        await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(3));
        const last = mutateAsync.mock.calls[2][0];
        expect(last.randomization_change).toBe('confirm');
        expect(last.queued_jobs).toBe('keep');
    });

    it('Back on arm lock sends nothing further', async () => {
        mutateAsync.mockImplementationOnce(() => refusal(409, 'randomization_locked', { assigned_count: 1 }));
        const user = userEvent.setup();
        renderWithProviders(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);
        await user.click(screen.getAllByRole('button', { name: /^Save$/i })[0]);
        await screen.findByTestId('arm-lock-dialog');
        await user.click(screen.getByRole('button', { name: /^Back$/i }));
        expect(mutateAsync).toHaveBeenCalledTimes(1);
    });
});