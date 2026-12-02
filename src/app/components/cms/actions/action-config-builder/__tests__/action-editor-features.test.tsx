/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IActionConfig } from '../../../../../../types/requests/admin/actions.types';

const state = vi.hoisted(() => ({
    empty: [] as never[],
    scheduleTypes: [
        { id: 1, lookupCode: 'immediately', lookupValue: 'Immediately' },
        { id: 2, lookupCode: 'from_record_field', lookupValue: 'From record field' },
    ],
    dateColumns: {
        columns: [
            { id: null, fieldKey: 'entry_date', displayName: 'Entry date', locked: true, standard: true, isFile: false },
            { id: 5, fieldKey: 'section_10', displayName: 'Appointment', locked: false, standard: false, isFile: false },
        ],
        options: [
            { value: 'entry_date', label: 'Entry date' },
            { value: 'section_10', label: 'Appointment' },
        ],
        empty: false,
    },
}));

vi.mock('../../../../../../hooks/useLookups', () => ({
    useLookupsByType: (type: string) => {
        if (type === 'actionScheduleTypes') return state.scheduleTypes;
        return state.empty;
    },
}));

vi.mock('../../../../../../hooks/useActionTranslations', () => ({
    useActionTranslations: () => ({ data: state.empty }),
}));

vi.mock('../../../../../../hooks/usePageKeywords', () => ({
    usePageKeywords: () => ({ data: state.empty }),
}));

vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: state.empty }),
}));

vi.mock('../../../plugins/hooks/usePluginJobTypes', () => ({
    usePluginJobTypes: () => ({ data: state.empty, isLoading: false }),
}));

vi.mock('../../../../../../api/admin/group.api', () => ({
    AdminGroupApi: { getAllGroups: vi.fn(async () => [{ id: 1, name: 'G1' }]) },
}));

vi.mock('../../../../../../api/admin/data.api', () => ({
    AdminDataApi: {
        listDataTables: vi.fn(async () => ({
            dataTables: [{ id: 7, name: 'tbl', displayName: 'Table' }],
        })),
    },
}));

vi.mock('../../action-schedule/useActionTableDateColumns', () => ({
    useActionTableDateColumns: () => ({ data: state.dateColumns }),
}));

vi.mock('../../../../../../api/admin/asset.api', () => ({
    AdminAssetApi: { getAssets: vi.fn(async () => ({ assets: [] })) },
}));

vi.mock('next/dynamic', () => ({
    default: () => {
        function Dyn() {
            return null;
        }
        return Dyn;
    },
}));

import { ActionConfigBuilder } from '../ActionConfigBuilder';

/** Keeps the latest config the editor wrote, as the form would send it on Save. */
function CaptureHarness({
    initial,
    onValue,
    recordDataTableId,
}: {
    initial: IActionConfig;
    onValue: (config: IActionConfig) => void;
    recordDataTableId?: number;
}) {
    const [cfg, setCfg] = useState(initial);
    return (
        <ActionConfigBuilder
            recordDataTableId={recordDataTableId}
            value={cfg}
            onChange={(next) => {
                setCfg(next);
                onValue(next);
            }}
        />
    );
}

const optionNamed = (name: string) => screen.findByRole('option', { name, hidden: true });

function Harness({ initial, recordDataTableId }: { initial: IActionConfig; recordDataTableId?: number }) {
    const [cfg, setCfg] = useState(initial);
    return (
        <ActionConfigBuilder
            recordDataTableId={recordDataTableId}
            value={cfg}
            onChange={setCfg}
        />
    );
}

describe('ActionConfigBuilder editor features', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('shows randomization mode only when randomize is on', async () => {
        const initial: IActionConfig = {
            blocks: [{
                jobs: [{ job_name: 'J', job_type: 'notification', schedule_time: { job_schedule_types: 'immediately' }, notification: { recipient: 'a@b.c' } }],
            }],
            randomize: false,
        };
        renderWithProviders(<Harness initial={initial} />);
        expect(screen.queryByLabelText(/Randomization mode/i)).not.toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Randomize'));
        await waitFor(() => {
            expect(screen.getAllByLabelText(/Randomization mode/i).length).toBeGreaterThan(0);
        });
    });

    it('does not offer impersonate_user_code in overwrite variables', async () => {
        const initial: IActionConfig = {
            blocks: [{ jobs: [{ job_name: 'J', job_type: 'add_group' }] }],
            overwrite_variables: true,
            selected_overwrite_variables: [],
        };
        renderWithProviders(<Harness initial={initial} />);
        expect(screen.queryByText('impersonate_user_code')).not.toBeInTheDocument();
    });

    it('opens configs that still contain impersonate_user_code', async () => {
        const initial: IActionConfig = {
            blocks: [{ jobs: [{ job_name: 'J', job_type: 'add_group' }] }],
            overwrite_variables: true,
            selected_overwrite_variables: ['impersonate_user_code', 'send_after'],
        };
        renderWithProviders(<Harness initial={initial} />);
        await waitFor(() => {
            expect(screen.getByText('Variable Overrides')).toBeInTheDocument();
        });
    });

    it('renders from_record_field schedule fields', async () => {
        const initial: IActionConfig = {
            blocks: [{
                jobs: [{
                    job_name: 'J',
                    job_type: 'notification',
                    schedule_time: { job_schedule_types: 'from_record_field', field_key: 'entry_date', offset_amount: 0, offset_unit: 'days', direction: 'after' },
                    notification: { recipient: '{{recipient.email}}' },
                }],
            }],
        };
        renderWithProviders(<Harness initial={initial} recordDataTableId={7} />);
        expect(await screen.findByTestId('from-record-field-schedule')).toBeInTheDocument();
    });
});

const NOTIFY_JOB = {
    job_name: 'J',
    job_type: 'notification',
    schedule_time: { job_schedule_types: 'immediately' },
    notification: { recipient: 'a@b.c' },
};

describe('ActionConfigBuilder writes what the editor sets (P6-A2)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
        Element.prototype.scrollIntoView = vi.fn();
    });

    it('writes each randomization mode into the config', async () => {
        const user = userEvent.setup();
        let latest: IActionConfig | null = null;
        renderWithProviders(
            <CaptureHarness
                initial={{ blocks: [{ jobs: [NOTIFY_JOB] }], randomize: true, randomization_mode: 'sticky' }}
                onValue={(c) => {
                    latest = c;
                }}
            />,
        );

        await user.click(screen.getAllByLabelText(/Randomization mode/i)[0]);
        await user.click(await optionNamed('Draw again at every trigger'));
        await waitFor(() => expect(latest?.randomization_mode).toBe('per_trigger'));

        await user.click(screen.getAllByLabelText(/Randomization mode/i)[0]);
        await user.click(await optionNamed('Keep the first draw (sticky)'));
        await waitFor(() => expect(latest?.randomization_mode).toBe('sticky'));
    });

    it('writes each kind of stop rule with its own fields', async () => {
        const user = userEvent.setup();
        let latest: IActionConfig | null = null;
        renderWithProviders(
            <CaptureHarness
                initial={{ blocks: [{ jobs: [NOTIFY_JOB] }], stop_rules: [] }}
                onValue={(c) => {
                    latest = c;
                }}
            />,
        );

        await user.click(screen.getByRole('button', { name: /Add rule/i }));
        await waitFor(() => expect(latest?.stop_rules).toEqual([{ kind: 'form_finished' }]));

        await user.click(screen.getAllByLabelText(/Form table/i)[0]);
        await user.click(await optionNamed('Table'));
        await waitFor(() => expect(latest?.stop_rules).toEqual([{ kind: 'form_finished', data_table_id: 7 }]));

        await user.click(screen.getAllByLabelText(/Stop when/i)[0]);
        await user.click(await optionNamed('The participant leaves a group'));
        await waitFor(() => expect(latest?.stop_rules).toEqual([{ kind: 'group_left' }]));

        await user.click(screen.getAllByLabelText(/^Group/i)[0]);
        await user.click(await optionNamed('G1'));
        await waitFor(() => expect(latest?.stop_rules).toEqual([{ kind: 'group_left', group_id: 1 }]));

        await user.click(screen.getAllByLabelText(/Stop when/i)[0]);
        await user.click(await optionNamed('A date has passed'));
        await waitFor(() => expect(latest?.stop_rules).toEqual([{ kind: 'date' }]));
    });

    it('shows a stored date stop rule as its UTC wall time', async () => {
        renderWithProviders(
            <Harness
                initial={{
                    blocks: [{ jobs: [NOTIFY_JOB] }],
                    stop_rules: [{ kind: 'date', at: '2026-12-01T10:30:00Z' }],
                }}
            />,
        );
        expect(await screen.findByText('01/12/2026 10:30')).toBeInTheDocument();
    });

    it('writes the record-date schedule: field, offset, unit, direction and time of day', async () => {
        const user = userEvent.setup();
        let latest: IActionConfig | null = null;
        renderWithProviders(
            <CaptureHarness
                recordDataTableId={7}
                initial={{
                    blocks: [{
                        jobs: [{
                            ...NOTIFY_JOB,
                            schedule_time: {
                                job_schedule_types: 'from_record_field',
                                field_key: 'entry_date',
                                offset_amount: 0,
                                offset_unit: 'days',
                                direction: 'after',
                            },
                        }],
                    }],
                }}
                onValue={(c) => {
                    latest = c;
                }}
            />,
        );
        await screen.findByTestId('from-record-field-schedule');
        const schedule = () => latest?.blocks?.[0]?.jobs?.[0]?.schedule_time;

        await user.click(screen.getAllByLabelText(/Date field of the record/i)[0]);
        await user.click(await optionNamed('Appointment'));
        await waitFor(() => expect(schedule()?.field_key).toBe('section_10'));

        const amount = screen.getByLabelText('Offset');
        await user.clear(amount);
        await user.type(amount, '3');
        await waitFor(() => expect(schedule()?.offset_amount).toBe(3));

        await user.click(screen.getAllByLabelText('Unit')[0]);
        await user.click(await optionNamed('Weeks'));
        await waitFor(() => expect(schedule()?.offset_unit).toBe('weeks'));

        await user.click(screen.getAllByLabelText('Before or after')[0]);
        await user.click(await optionNamed('Before'));
        await waitFor(() => expect(schedule()?.direction).toBe('before'));

        fireEvent.change(screen.getByLabelText('at (optional)'), { target: { value: '09:30' } });
        await waitFor(() => expect(schedule()?.at_time).toBe('09:30'));

        expect(schedule()).toMatchObject({
            job_schedule_types: 'from_record_field',
            field_key: 'section_10',
            offset_amount: 3,
            offset_unit: 'weeks',
            direction: 'before',
            at_time: '09:30',
        });
    });
});
