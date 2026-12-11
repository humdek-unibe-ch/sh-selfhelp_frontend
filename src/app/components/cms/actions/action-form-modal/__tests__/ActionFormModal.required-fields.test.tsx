/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * What Save asks for: an action that would do nothing (no group), or send a raw text key
 * (a reminder without text), cannot be saved.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IActionJobConfig } from '../../../../../../types/requests/admin/actions.types';

const state = vi.hoisted(() => ({ details: undefined as unknown }));

vi.mock('../../../../../../hooks/useActions', () => ({
    useCreateAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useActionDetails: () => ({ data: state.details, isLoading: false, isError: false, error: null }),
}));
vi.mock('../../../../../../hooks/useLookups', () => ({
    useLookupsByType: () => [{ id: 3, lookupValue: 'Finished', lookupCode: 'finished' }],
}));
vi.mock('../../../../../../hooks/useInterpolationVariables', () => ({
    useInterpolationVariables: () => ({ data: {} }),
}));
vi.mock('../../../../../../hooks/useData', () => ({
    useDataTables: () => ({ data: { dataTables: [{ id: 7, name: 'dt', displayName: 'DT' }] } }),
}));
vi.mock('../../../../../../api/admin/group.api', () => ({
    AdminGroupApi: { getAllGroups: vi.fn(async () => []) },
}));
vi.mock('../../action-config-builder/ActionConfigBuilder', () => ({
    ActionConfigBuilder: () => null,
}));

import { ActionFormModal } from '../ActionFormModal';

const TEXTS = { notification_types: 'email', recipient: '{{recipient.email}}', subject: 'Hello', body: 'Text' };

function openWithJob(job: IActionJobConfig) {
    state.details = {
        id: 5,
        name: 'My action',
        action_trigger_type: { id: 3 },
        data_table: { id: 7 },
        config: {
            blocks: [{ jobs: [{ job_name: 'Job', schedule_time: { job_schedule_types: 'immediately' }, ...job }] }],
        },
    };
    renderWithProviders(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);
}

beforeEach(() => {
    state.details = undefined;
});

describe('ActionFormModal, required fields', () => {
    it('asks for the group of an "Add group" job', () => {
        openWithJob({ job_type: 'add_group', job_add_remove_groups: [] });
        expect(screen.getByText('Group to add or remove')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    it('saves an "Add group" job that has a group', () => {
        openWithJob({ job_type: 'add_group', job_add_remove_groups: ['1'] });
        expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    it('asks for the subject and body of a reminder', () => {
        openWithJob({
            job_type: 'notification_with_reminder',
            notification: TEXTS,
            reminders: [{ notification: { ...TEXTS, subject: 'block_0.job_0.reminders.0.notification.subject' } }],
        });
        expect(screen.getByText('Subject of reminder 1')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    it('saves a reminder that has its texts', () => {
        openWithJob({
            job_type: 'notification_with_reminder',
            notification: TEXTS,
            reminders: [{ notification: TEXTS }],
        });
        expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    it('shows the preselected trigger of a new action', () => {
        renderWithProviders(<ActionFormModal opened mode="create" onClose={() => undefined} />);
        expect(screen.getByRole('combobox', { name: /Trigger type/ })).toHaveValue('Finished');
    });
});
