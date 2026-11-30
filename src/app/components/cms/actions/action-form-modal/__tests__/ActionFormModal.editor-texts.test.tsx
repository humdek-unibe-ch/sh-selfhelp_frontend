/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The action editor with its real config builder (fix round 1, F1-P6):
 *
 * - A1: an action whose notification holds plain texts (written through the API: no text keys, no saved
 *   translations) opens with those texts shown, can be saved, and moves a text to its key when it is edited.
 * - A2: the builder's pickers (groups, tables, assets) refused with 403 leave no unhandled rejection, and the
 *   editor still saves an email job.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IUpdateActionRequest } from '../../../../../../types/requests/admin/actions.types';

const api = vi.hoisted(() => ({
    getAllGroups: vi.fn(),
    listDataTables: vi.fn(),
    getAssets: vi.fn(),
    updateAction: vi.fn(),
}));

const state = vi.hoisted(() => ({
    empty: [] as never[],
    variables: {} as Record<string, string>,
    details: null as unknown,
    languages: [
        { id: 2, locale: 'de-CH', language: 'Deutsch' },
        { id: 3, locale: 'en-GB', language: 'English' },
    ],
    triggerLookups: [
        { id: 1, lookupCode: 'started', lookupValue: 'Record started' },
        { id: 3, lookupCode: 'finished', lookupValue: 'Record finished' },
    ],
    scheduleTypes: [{ id: 1, lookupCode: 'immediately', lookupValue: 'Immediately' }],
    dateColumns: { columns: [], options: [], empty: true },
}));

vi.mock('../../../../../../hooks/useActions', () => ({
    useCreateAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateAction: () => ({ mutateAsync: api.updateAction, isPending: false }),
    useActionDetails: () => ({ data: state.details, isLoading: false, isError: false, error: null }),
}));

vi.mock('../../../../../../hooks/useLookups', () => ({
    useLookupsByType: (type: string) => {
        if (type === 'actionTriggerTypes') return state.triggerLookups;
        if (type === 'actionScheduleTypes') return state.scheduleTypes;
        return state.empty;
    },
}));

vi.mock('../../../../../../hooks/useInterpolationVariables', () => ({
    useInterpolationVariables: () => ({ data: state.variables }),
}));

vi.mock('../../../../../../hooks/useActionTranslations', () => ({
    useActionTranslations: () => ({ data: state.empty }),
}));

vi.mock('../../../../../../hooks/usePageKeywords', () => ({
    usePageKeywords: () => ({ data: state.empty }),
}));

vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: state.languages }),
}));

vi.mock('../../../plugins/hooks/usePluginJobTypes', () => ({
    usePluginJobTypes: () => ({ data: state.empty, isLoading: false }),
}));

vi.mock('../../action-schedule/useActionTableDateColumns', () => ({
    useActionTableDateColumns: () => ({ data: state.dateColumns }),
}));

vi.mock('../../../../../../api/admin/group.api', () => ({
    AdminGroupApi: { getAllGroups: (...args: unknown[]) => api.getAllGroups(...args) },
}));

vi.mock('../../../../../../api/admin/data.api', () => ({
    AdminDataApi: { listDataTables: (...args: unknown[]) => api.listDataTables(...args) },
}));

vi.mock('../../../../../../api/admin/asset.api', () => ({
    AdminAssetApi: { getAssets: (...args: unknown[]) => api.getAssets(...args) },
}));

vi.mock('next/dynamic', () => ({
    default: () => {
        function Dyn() {
            return null;
        }
        return Dyn;
    },
}));

// The condition editor reads the pages and the plugin manifest; the texts and pickers do not need it.
vi.mock('../../../shared/field-components/ConditionBuilderField', () => ({
    ConditionBuilderField: () => null,
}));

// The mention editors are TipTap: a plain input and textarea stand in for them, the rest is real.
vi.mock('../../../shared/field-components/TextInputWithMentions', () => ({
    TextInputWithMentions: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
        <input aria-label="Subject text" value={value} onChange={(event) => onChange(event.currentTarget.value)} />
    ),
}));

vi.mock('../../../shared/field-components/RichTextField', () => ({
    RichTextField: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
        <textarea aria-label="Body text" value={value} onChange={(event) => onChange(event.currentTarget.value)} />
    ),
}));

import { ActionFormModal } from '../ActionFormModal';

const BLOCK_KEY = 'qablockkey0001';
const JOB_KEY = 'qajobkey000001';
const SUBJECT_KEY = `block_${BLOCK_KEY}.job_${JOB_KEY}.notification.subject`;
const BODY_KEY = `block_${BLOCK_KEY}.job_${JOB_KEY}.notification.body`;

function actionWithNotification(notification: Record<string, unknown>) {
    return {
        id: 5,
        name: 'Welcome mail',
        action_trigger_type: { id: 3, lookup_code: 'finished' },
        data_table: { id: 3, name: 'dt', displayName: 'DT' },
        config: {
            blocks: [
                {
                    key: BLOCK_KEY,
                    block_name: 'Welcome',
                    jobs: [
                        {
                            key: JOB_KEY,
                            job_name: 'Welcome mail',
                            job_type: 'notification',
                            schedule_time: { job_schedule_types: 'immediately' },
                            notification: { notification_types: 'email', recipient: '{{recipient.email}}', ...notification },
                        },
                    ],
                },
            ],
        },
    };
}

/** What the person sent on Save: the one body the editor passed to the update request. */
function savedBody(): IUpdateActionRequest {
    expect(api.updateAction).toHaveBeenCalledTimes(1);
    return api.updateAction.mock.calls[0][0] as IUpdateActionRequest;
}

function savedNotification(): Record<string, unknown> {
    const notification = savedBody().config?.blocks?.[0]?.jobs?.[0]?.notification;
    expect(notification).toBeDefined();
    return notification as unknown as Record<string, unknown>;
}

const saveButton = () => screen.getAllByRole('button', { name: /^Save$/i })[0];

describe('ActionFormModal editor: texts and pickers (fix round 1, F1-P6)', () => {
    beforeEach(() => {
        api.getAllGroups.mockResolvedValue([{ id: 1, name: 'G1' }]);
        api.listDataTables.mockResolvedValue({ dataTables: [{ id: 3, name: 'dt', displayName: 'DT' }] });
        api.getAssets.mockResolvedValue({ assets: [] });
        api.updateAction.mockResolvedValue({});
    });

    describe('A1: plain texts in a notification', () => {
        const plainTexts = { subject: 'Welcome back', body: '<p>Thanks for coming</p>' };

        it('shows the plain subject and body, enables Save and saves them as they are', async () => {
            state.details = actionWithNotification(plainTexts);
            const user = userEvent.setup();

            renderWithProviders(<ActionFormModal opened onClose={vi.fn()} mode="edit" actionId={5} />);

            expect(await screen.findByDisplayValue('Welcome back')).toBeInTheDocument();
            expect(screen.getByLabelText('Body text')).toHaveValue('<p>Thanks for coming</p>');
            expect(screen.queryByText(/Complete these required fields/i)).not.toBeInTheDocument();
            expect(saveButton()).toBeEnabled();

            await user.click(saveButton());

            await waitFor(() => expect(api.updateAction).toHaveBeenCalledTimes(1));
            expect(savedNotification()).toMatchObject(plainTexts);
            expect(savedBody().translations).toBeUndefined();
        });

        it('shows the plain text under every language', async () => {
            state.details = actionWithNotification(plainTexts);
            const user = userEvent.setup();

            renderWithProviders(<ActionFormModal opened onClose={vi.fn()} mode="edit" actionId={5} />);
            expect(await screen.findByDisplayValue('Welcome back')).toBeInTheDocument();

            await user.click(screen.getByText('en-GB'));

            expect(screen.getByLabelText('Subject text')).toHaveValue('Welcome back');
            expect(screen.getByLabelText('Body text')).toHaveValue('<p>Thanks for coming</p>');
        });

        it('moves an edited text to its key with a text for every language, and leaves the other text alone', async () => {
            state.details = actionWithNotification(plainTexts);
            const user = userEvent.setup();

            renderWithProviders(<ActionFormModal opened onClose={vi.fn()} mode="edit" actionId={5} />);
            expect(await screen.findByDisplayValue('Welcome back')).toBeInTheDocument();

            await user.click(screen.getByText('en-GB'));
            const subject = screen.getByLabelText('Subject text');
            await user.clear(subject);
            await user.type(subject, 'Welcome, friend');

            await waitFor(() => expect(saveButton()).toBeEnabled());
            await user.click(saveButton());

            await waitFor(() => expect(api.updateAction).toHaveBeenCalledTimes(1));
            expect(savedNotification()).toMatchObject({ subject: SUBJECT_KEY, body: '<p>Thanks for coming</p>' });
            expect(savedBody().translations).toEqual([
                { translation_key: SUBJECT_KEY, id_languages: 2, content: 'Welcome back' },
                { translation_key: SUBJECT_KEY, id_languages: 3, content: 'Welcome, friend' },
            ]);
        });

        it('still asks for a text that is missing', async () => {
            state.details = actionWithNotification({ subject: 'Welcome back' });

            renderWithProviders(<ActionFormModal opened onClose={vi.fn()} mode="edit" actionId={5} />);

            expect(await screen.findByDisplayValue('Welcome back')).toBeInTheDocument();
            expect(await screen.findByText('Notification body')).toBeInTheDocument();
            expect(saveButton()).toBeDisabled();
        });
    });

    describe('A2: pickers refused with 403', () => {
        it('leaves no unhandled rejection and still saves an email job', async () => {
            const refused = Object.assign(new Error('Request failed with status code 403'), {
                response: { status: 403, data: { status: 403, error: 'Forbidden' } },
            });
            api.getAllGroups.mockRejectedValue(refused);
            api.listDataTables.mockRejectedValue(refused);
            api.getAssets.mockRejectedValue(refused);
            const unhandled: unknown[] = [];
            const noteUnhandled = (reason: unknown) => {
                unhandled.push(reason);
            };
            process.on('unhandledRejection', noteUnhandled);
            state.details = actionWithNotification({});
            const user = userEvent.setup();

            try {
                renderWithProviders(<ActionFormModal opened onClose={vi.fn()} mode="edit" actionId={5} />);

                await waitFor(() => {
                    expect(api.getAllGroups).toHaveBeenCalled();
                    expect(api.listDataTables).toHaveBeenCalled();
                    expect(api.getAssets).toHaveBeenCalled();
                });
                // The refused reads settle; a rejection nobody handles is reported on a later turn of the event loop.
                await new Promise((resolve) => setTimeout(resolve, 50));
                expect(unhandled).toEqual([]);

                // The editor works: the email job takes its texts and is saved.
                await user.type(await screen.findByLabelText('Subject text'), 'Hello');
                await user.type(screen.getByLabelText('Body text'), 'World');
                await waitFor(() => expect(saveButton()).toBeEnabled());
                await user.click(saveButton());

                await waitFor(() => expect(api.updateAction).toHaveBeenCalledTimes(1));
                expect(savedNotification()).toMatchObject({
                    notification_types: 'email',
                    recipient: '{{recipient.email}}',
                    subject: SUBJECT_KEY,
                    body: BODY_KEY,
                });
                expect(savedBody().translations).toEqual([
                    { translation_key: SUBJECT_KEY, id_languages: 2, content: 'Hello' },
                    { translation_key: BODY_KEY, id_languages: 2, content: 'World' },
                ]);
                expect(unhandled).toEqual([]);
            } finally {
                process.off('unhandledRejection', noteUnhandled);
            }
        });
    });
});
