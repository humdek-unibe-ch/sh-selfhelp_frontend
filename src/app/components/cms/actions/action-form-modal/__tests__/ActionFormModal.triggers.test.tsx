/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const mutateAsync = vi.fn(async (_body: unknown) => ({}));

const TRIGGER_LOOKUPS = [
    { id: 1, lookupCode: 'started', lookupValue: 'Record started' },
    { id: 2, lookupCode: 'updated', lookupValue: 'Record updated' },
    { id: 3, lookupCode: 'finished', lookupValue: 'Record finished' },
    { id: 4, lookupCode: 'deleted', lookupValue: 'Record deleted' },
    { id: 5, lookupCode: 'group_joined', lookupValue: 'Group joined' },
    { id: 6, lookupCode: 'group_left', lookupValue: 'Group left' },
    { id: 7, lookupCode: 'user_registered', lookupValue: 'User registered' },
    { id: 8, lookupCode: 'user_inactive', lookupValue: 'User inactive' },
    { id: 9, lookupCode: 'time', lookupValue: 'Time' },
];

const WEEKDAY_LOOKUPS = [
    { id: 21, lookupCode: 'monday', lookupValue: 'Monday' },
    { id: 22, lookupCode: 'tuesday', lookupValue: 'Tuesday' },
];

vi.mock('../../../../../../hooks/useActions', () => ({
    useCreateAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateAction: () => ({ mutateAsync, isPending: false }),
    useActionDetails: () => ({
        data: {
            id: 5,
            name: 'My Action',
            action_trigger_type: { id: 3, lookup_code: 'finished' },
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
    useLookupsByType: (type: string) => {
        if (type === 'actionTriggerTypes') return TRIGGER_LOOKUPS;
        if (type === 'weekdays') return WEEKDAY_LOOKUPS;
        return [];
    },
}));

vi.mock('../../../../../../hooks/useData', () => ({
    useDataTables: () => ({ data: { dataTables: [{ id: 3, name: 'dt', displayName: 'DT' }] } }),
}));

vi.mock('../../../../../../hooks/useInterpolationVariables', () => ({
    useInterpolationVariables: () => ({ data: {} }),
}));

vi.mock('../../../../../../api/admin/group.api', () => ({
    AdminGroupApi: { getAllGroups: vi.fn(async () => [{ id: 1, name: 'G1' }]) },
}));

vi.mock('../../action-config-builder/ActionConfigBuilder', () => ({
    ActionConfigBuilder: () => null,
}));

import { ActionFormModal } from '../ActionFormModal';

const optionNamed = (name: string) => screen.findByRole('option', { name, hidden: true });

type TUser = ReturnType<typeof userEvent.setup>;

/** The person opens a select by its label and picks the option with the given text. */
async function pick(user: TUser, label: RegExp | string, option: string) {
    await user.click(screen.getAllByLabelText(label)[0]);
    await user.click(await optionNamed(option));
}

interface ITriggerCase {
    code: string;
    triggerLabel: string;
    /** The form opens on this trigger: no need to pick it. */
    initial?: boolean;
    fill: (user: TUser) => Promise<void>;
    expected: Record<string, unknown>;
}

// The form opens on "Record finished" with table DT; another record trigger keeps that table (F391).
const CASES: ITriggerCase[] = [
    { code: 'started', triggerLabel: 'Record started', fill: async () => undefined, expected: { id_action_trigger_types: 1, id_data_tables: 3, trigger_config: null } },
    { code: 'updated', triggerLabel: 'Record updated', fill: async () => undefined, expected: { id_action_trigger_types: 2, id_data_tables: 3, trigger_config: null } },
    { code: 'finished', triggerLabel: 'Record finished', initial: true, fill: async () => undefined, expected: { id_action_trigger_types: 3, id_data_tables: 3, trigger_config: null } },
    { code: 'deleted', triggerLabel: 'Record deleted', fill: async () => undefined, expected: { id_action_trigger_types: 4, id_data_tables: 3, trigger_config: null } },
    { code: 'group_joined', triggerLabel: 'Group joined', fill: (u) => pick(u, /^Groups/i, 'G1'), expected: { id_action_trigger_types: 5, id_data_tables: null, trigger_config: { group_ids: [1] } } },
    { code: 'group_left', triggerLabel: 'Group left', fill: (u) => pick(u, /^Groups/i, 'G1'), expected: { id_action_trigger_types: 6, id_data_tables: null, trigger_config: { group_ids: [1] } } },
    { code: 'user_registered', triggerLabel: 'User registered', fill: async () => undefined, expected: { id_action_trigger_types: 7, id_data_tables: null, trigger_config: {} } },
    {
        code: 'user_inactive',
        triggerLabel: 'User inactive',
        fill: async (u) => {
            await u.type(screen.getByLabelText(/Inactive days/i), '14');
        },
        expected: { id_action_trigger_types: 8, id_data_tables: null, trigger_config: { inactive_days: 14 } },
    },
    {
        code: 'time',
        triggerLabel: 'Time',
        fill: async (u) => {
            fireEvent.change(screen.getByLabelText(/Time of day/i), { target: { value: '09:30' } });
            await pick(u, /^Groups/i, 'G1');
            await pick(u, /^Weekdays/i, 'Monday');
        },
        expected: {
            id_action_trigger_types: 9,
            id_data_tables: null,
            trigger_config: { group_ids: [1], time: { at: '09:30', days_of_week: ['monday'] } },
        },
    },
];

describe('ActionFormModal saves each trigger (P6-A2)', () => {
    beforeEach(() => {
        mutateAsync.mockClear();
        // jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
        Element.prototype.scrollIntoView = vi.fn();
    });

    it.each(CASES)('sends the table or trigger_config of the $code trigger', async ({ triggerLabel, initial, fill, expected }) => {
        const user = userEvent.setup();
        renderWithProviders(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);

        if (!initial) {
            await pick(user, /Trigger type/i, triggerLabel);
        }
        await fill(user);

        const save = screen.getAllByRole('button', { name: /^Save$/i })[0];
        await waitFor(() => expect(save).toBeEnabled());
        await user.click(save);

        await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
        expect(mutateAsync.mock.calls[0][0]).toMatchObject({ name: 'My Action', ...expected });
    });

    it('keeps the table, shown and saved, when the trigger changes between record triggers (F391)', async () => {
        const user = userEvent.setup();
        renderWithProviders(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);

        expect(screen.getAllByLabelText(/Data table/i)[0]).toHaveValue('DT');
        await pick(user, /Trigger type/i, 'Record started');
        expect(screen.getAllByLabelText(/Data table/i)[0]).toHaveValue('DT');

        const save = screen.getAllByRole('button', { name: /^Save$/i })[0];
        await waitFor(() => expect(save).toBeEnabled());
        await user.click(save);
        await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
        expect(mutateAsync.mock.calls[0][0]).toMatchObject({ id_action_trigger_types: 1, id_data_tables: 3 });
    });

    it('clears the table, shown and stored, through a trigger without a table (F391)', async () => {
        const user = userEvent.setup();
        renderWithProviders(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);

        await pick(user, /Trigger type/i, 'Group joined');
        expect(screen.queryByLabelText(/Data table/i)).not.toBeInTheDocument();
        await pick(user, /Trigger type/i, 'Record started');

        expect(screen.getAllByLabelText(/Data table/i)[0]).toHaveValue('');
        expect(screen.getAllByRole('button', { name: /^Save$/i })[0]).toBeDisabled();
    });

    it('does not offer Save for a time trigger until it has a time and a group', async () => {
        const user = userEvent.setup();
        renderWithProviders(<ActionFormModal opened mode="edit" actionId={5} onClose={() => undefined} />);

        await pick(user, /Trigger type/i, 'Time');
        expect(screen.getAllByRole('button', { name: /^Save$/i })[0]).toBeDisabled();
        expect(screen.getByText('Time of day (HH:MM)')).toBeInTheDocument();
        expect(screen.getByText('At least one group')).toBeInTheDocument();
    });
});
