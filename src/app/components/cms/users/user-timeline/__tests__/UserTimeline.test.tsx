/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openFilterCards } from '../../../../../../test-utils/openFilterCards';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { IUserTimelineData, ITimelineEvent } from '../../../../../../shared';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const apiState = vi.hoisted(() => ({
    getTimeline: vi.fn(),
    moveTestClock: vi.fn(),
    held: new Set<string>([
        'admin.user.read',
        'admin.data.read',
        'admin.scheduled_job.read',
        'admin.action.read',
        'admin.user.update',
    ]),
}));

vi.mock('@mantine/hooks', async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    return {
        ...actual,
        useIntersection: () => ({ ref: () => undefined, entry: null }),
    };
});

vi.mock('../../../../../../api/admin/timeline.api', () => ({
    AdminTimelineApi: {
        getTimeline: (...args: unknown[]) => apiState.getTimeline(...args),
        moveTestClock: (...args: unknown[]) => apiState.moveTestClock(...args),
    },
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({
        permissionChecker: { hasPermission: (name: string) => apiState.held.has(name) },
    }),
}));

vi.mock('../../../data/modals/AdminDataHistoryModal', () => ({
    AdminDataHistoryModal: ({ opened, tableName, recordId }: { opened: boolean; tableName: string; recordId: number }) =>
        opened ? <div data-testid="data-history-modal">{tableName}:{recordId}</div> : null,
}));

vi.mock('../../../scheduled-jobs/scheduled-job-details-modal/ScheduledJobDetailsModal', () => ({
    ScheduledJobDetailsModal: ({ opened, jobId }: { opened: boolean; jobId?: number }) =>
        opened ? <div data-testid="job-details-modal">job:{jobId}</div> : null,
}));

vi.mock('../../../../shared/history', () => ({
    RevisionHistoryModal: ({ opened, kind, itemId }: { opened: boolean; kind: string; itemId: number | null }) =>
        opened ? <div data-testid={`history-modal-${kind}`}>history:{itemId}</div> : null,
}));

import { UserTimelinePage } from '../UserTimelinePage';

const SUBJECT = {
    user_id: 42,
    label: 'Alex Example',
    is_test: true,
    test_clock_offset_seconds: 86_400,
};

function page(events: ITimelineEvent[], next_cursor: string | null = null): IUserTimelineData {
    return { subject: SUBJECT, events, next_cursor };
}

function recordEvent(overrides: Partial<ITimelineEvent> = {}): ITimelineEvent {
    return {
        id: 'record:10@v1',
        at: '2026-11-27T12:00:00.000Z',
        kind: 'record_saved',
        actor: { user_id: 42, label: 'Alex Example', kind: 'user' },
        refs: { record_ref: 'record:10@v1', table_id: 3 },
        title: 'Updated a record in "Weekly check-in"',
        detail: {
            table: { id: 3, name: 'weekly', display_name: 'Weekly check-in' },
            record_id: 10,
            version: 2,
            operation: 'update',
            entered_on_behalf: false,
        },
        links: {},
        visible: true,
        ...overrides,
    };
}

type TTimelineCall = [number, { kinds?: string[]; limit?: number; cursor?: string | null; action_id?: number }];

/** The calls of the history list; the outlook (what comes next, what did not happen) asks for 200 lines. */
function historyCalls(): TTimelineCall[] {
    return (apiState.getTimeline.mock.calls as TTimelineCall[]).filter(([, params]) => params.limit !== 200);
}

function outlookCalls(): TTimelineCall[] {
    return (apiState.getTimeline.mock.calls as TTimelineCall[]).filter(([, params]) => params.limit === 200);
}

function renderTimeline(userId = 42, searchParams = '') {
    return renderWithProviders(
        <NuqsTestingAdapter searchParams={searchParams} hasMemory>
            <UserTimelinePage userId={userId} />
        </NuqsTestingAdapter>,
    );
}

async function historyTable() {
    return within(await screen.findByRole('table', { name: 'History' }));
}

/** Choose a value in one of the filter selects, as a person does with the mouse. */
async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
    await user.click(screen.getAllByLabelText(label)[0]);
    await user.click(await screen.findByRole('option', { name: option, hidden: true }));
}

async function applyFilters(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Apply Filters' }));
}

const DAY = 86_400_000;

function jobEvent(id: number, kind: ITimelineEvent['kind'], overrides: Partial<ITimelineEvent> = {}, job: Record<string, unknown> = {}): ITimelineEvent {
    return recordEvent({
        id: `job:${id}:${kind}`,
        kind,
        title: `Server title of job ${id}`,
        actor: { user_id: null, label: 'System', kind: 'system' },
        refs: { job_id: id, action_id: 5 },
        detail: {
            job: { id, type: 'email', status: 'done', planned_at: '2026-11-27T11:00:00.000Z', ...job },
            description: 'Job',
            action: { id: 5, name: 'Welcome', ref: 'action:5@v2' },
            position: { block: 1 },
            arm: ['b-key'],
            arm_hidden: false,
        },
        ...overrides,
    });
}

describe('UserTimelinePage', () => {
    beforeEach(() => openFilterCards('user-timeline'));

    beforeEach(() => {
        vi.stubEnv('TZ', 'UTC');
        apiState.getTimeline.mockReset();
        apiState.moveTestClock.mockReset();
        apiState.held = new Set([
            PERMISSIONS.ADMIN_USER_READ,
            PERMISSIONS.ADMIN_DATA_READ,
            PERMISSIONS.ADMIN_SCHEDULED_JOB_READ,
            PERMISSIONS.ADMIN_ACTION_READ,
            PERMISSIONS.ADMIN_USER_UPDATE,
        ]);
        apiState.getTimeline.mockResolvedValue(page([recordEvent()]));
        apiState.moveTestClock.mockResolvedValue({ test_clock_offset_seconds: 172_800 });
    });

    describe('history', () => {
        it('describes events in the researcher\'s words, not with ids or technical labels', async () => {
            apiState.getTimeline.mockResolvedValue(
                page([
                    jobEvent(1, 'job_sent', {}, { type: 'task' }),
                    jobEvent(2, 'job_skipped', {}, { reason: 'paused', status: 'skipped' }),
                    recordEvent({
                        id: 'trigger_log:3:skipped',
                        kind: 'trigger_skipped',
                        title: 'Server title',
                        detail: { action: { id: 6, name: 'Nudge' }, reason: 'condition_false' },
                    }),
                    recordEvent({
                        id: 'membership:1',
                        kind: 'group_joined',
                        title: 'Server title',
                        actor: { user_id: null, label: 'Scheduled job', kind: 'job' },
                        detail: { group: { id: 9, name: 'Group A' } },
                    }),
                ]),
            );
            renderTimeline();
            const history = await historyTable();
            expect(await history.findByText('Task done')).toBeInTheDocument();
            expect(history.getByText('Email not sent')).toBeInTheDocument();
            expect(history.getByText(/action Welcome · The action is paused/)).toBeInTheDocument();
            expect(history.getByText('Action planned nothing')).toBeInTheDocument();
            expect(history.getByText(/action Nudge · The condition was not met/)).toBeInTheDocument();
            expect(history.getByText('Joined group Group A')).toBeInTheDocument();
            expect(history.getByText('by a scheduled job')).toBeInTheDocument();
            expect(history.queryByText(/b-key|Arm:/)).not.toBeInTheDocument();
        });

        it('keeps the neutral text of the server for a group change whose group the viewer may not see', async () => {
            apiState.getTimeline.mockResolvedValue(
                page([recordEvent({ id: 'membership:2', kind: 'group_joined', title: 'Group change by a randomized action', detail: null })]),
            );
            renderTimeline();
            const history = await historyTable();
            expect(await history.findByText('Group change by a randomized action')).toBeInTheDocument();
            expect(history.queryByText(/Joined group/)).not.toBeInTheDocument();
        });

        it('keeps an effect under its cause when the effect happened on a later day', async () => {
            apiState.getTimeline.mockResolvedValue(
                page([
                    jobEvent(7, 'job_sent', { at: '2026-11-28T09:00:00.000Z', links: { caused_by: 'job:7:job_planned' } }),
                    jobEvent(7, 'job_planned', { at: '2026-11-27T11:00:00.000Z' }),
                ]),
            );
            renderTimeline();
            const history = await historyTable();
            await history.findByText('Email sent');
            // One day heading only: the sent line belongs to the chain that started on the 27th.
            expect(history.getAllByText(/2026/).filter((node) => /^\w+day,/.test(node.textContent ?? ''))).toHaveLength(1);
            const planned = history.getByTestId('timeline-row-job:7:job_planned');
            const sent = history.getByTestId('timeline-row-job:7:job_sent');
            expect(planned.compareDocumentPosition(sent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
            // The later day shows its date, not only a time.
            expect(sent).toHaveTextContent(/28/);
        });

        it('folds a chain of more than three events and unfolds it on request', async () => {
            const cause = jobEvent(1, 'job_planned');
            const effects = [2, 3, 4, 5].map((n) =>
                jobEvent(n, 'job_cancelled', { at: `2026-11-27T12:0${n}:00.000Z`, links: { caused_by: 'job:1:job_planned' } }),
            );
            apiState.getTimeline.mockResolvedValue(page([cause, ...effects]));
            renderTimeline();
            const history = await historyTable();
            const toggle = await history.findByRole('button', { name: 'Show 4 events that followed' });
            expect(history.queryByText('Email cancelled')).not.toBeInTheDocument();
            await userEvent.click(toggle);
            expect(history.getAllByText('Email cancelled')).toHaveLength(4);
            expect(history.getByRole('button', { name: 'Hide what followed' })).toHaveAttribute('aria-expanded', 'true');
        });

        it('draws a hidden line muted and gives it no way to open', async () => {
            apiState.getTimeline.mockResolvedValue(
                page([recordEvent({ id: 'hidden:1', visible: false, title: 'A line you may not read', detail: null })]),
            );
            renderTimeline();
            const history = await historyTable();
            const row = await history.findByTestId('timeline-row-hidden:1');
            expect(row).toHaveTextContent('A line you may not read');
            expect(within(row).queryByRole('button')).not.toBeInTheDocument();
        });

        it('loads older events once per cursor and marks the start of the timeline', async () => {
            apiState.getTimeline.mockImplementation(async (_userId: number, params: { cursor?: string | null }) => {
                if (params?.cursor === 'cursor-2') {
                    return page([recordEvent({ id: 'p2', at: '2026-11-20T12:00:00.000Z' })], null);
                }
                return page([recordEvent({ id: 'p1' })], 'cursor-2');
            });
            renderTimeline();
            await userEvent.click(await screen.findByRole('button', { name: 'Load older events' }));
            expect(await screen.findByTestId('timeline-row-p2')).toBeInTheDocument();
            expect(historyCalls()).toHaveLength(2);
            expect(historyCalls()[1][1].cursor).toBe('cursor-2');
            expect(await screen.findByTestId('timeline-end')).toHaveTextContent('Start of the timeline');
        });

        it('says that nothing happened yet when the timeline is empty', async () => {
            apiState.getTimeline.mockResolvedValue(page([]));
            renderTimeline();
            expect(await screen.findByText('Nothing has happened yet')).toBeInTheDocument();
        });
    });

    describe('what comes next and what did not happen', () => {
        it('lists waiting jobs soonest first, marks an overdue one on the participant\'s clock, and gives each skip its reason', async () => {
            const now = Date.now();
            // The test participant's clock is one day ahead (SUBJECT): a job due in 12 hours is already overdue for them.
            apiState.getTimeline.mockResolvedValue(
                page([
                    jobEvent(1, 'job_planned', { at: '2026-11-27T11:00:00.000Z' }, { status: 'queued', due_at: new Date(now + 5 * DAY).toISOString() }),
                    jobEvent(2, 'job_planned', { at: '2026-11-27T10:00:00.000Z' }, { status: 'queued', due_at: new Date(now + DAY / 2).toISOString(), type: 'notification' }),
                    jobEvent(3, 'job_planned', { at: '2026-11-27T09:00:00.000Z' }, { status: 'done' }),
                    jobEvent(4, 'job_skipped', { at: '2026-11-26T10:00:00.000Z' }, { status: 'skipped', reason: 'paused' }),
                    recordEvent({
                        id: 'trigger_log:9:skipped',
                        kind: 'trigger_skipped',
                        at: '2026-11-25T10:00:00.000Z',
                        detail: { action: { id: 6, name: 'Nudge' }, reason: 'condition_false' },
                    }),
                ]),
            );
            const user = userEvent.setup();
            renderTimeline();
            await user.click(await screen.findByRole('tab', { name: /Coming up/ }));
            const coming = within(await screen.findByRole('region', { name: 'Coming up' }));
            const rows = await coming.findAllByText(/^(Email|Push notification)$/);
            expect(rows.map((node) => node.textContent)).toEqual(['Push notification', 'Email']);
            expect(coming.getByText('Due, not run yet')).toBeInTheDocument();
            expect(coming.getByText('Waiting')).toBeInTheDocument();
            expect(coming.queryByText(/status|queued/i)).not.toBeInTheDocument();

            await user.click(screen.getByRole('tab', { name: /Did not happen/ }));
            const notDone = within(await screen.findByRole('region', { name: 'Did not happen' }));
            expect(notDone.getByText('Email not sent')).toBeInTheDocument();
            expect(notDone.getByText('Why: The action is paused.')).toBeInTheDocument();
            expect(notDone.getByText('Action planned nothing')).toBeInTheDocument();
            expect(notDone.getByText('Why: The condition was not met.')).toBeInTheDocument();
        });

        it('shows the history first and counts what comes next and what did not happen on their tabs', async () => {
            apiState.getTimeline.mockResolvedValue(
                page([
                    jobEvent(1, 'job_planned', {}, { status: 'queued', due_at: new Date(Date.now() + 5 * DAY).toISOString() }),
                    jobEvent(2, 'job_skipped', {}, { status: 'skipped', reason: 'paused' }),
                ]),
            );
            renderTimeline();
            expect(await screen.findByRole('tab', { name: /History/ })).toHaveAttribute('aria-selected', 'true');
            await waitFor(() => {
                expect(screen.getByRole('tab', { name: /Coming up/ })).toHaveTextContent('1');
            });
            expect(screen.getByRole('tab', { name: /Did not happen/ })).toHaveTextContent('1');
            expect(await screen.findByRole('table', { name: 'History' })).toBeVisible();
        });

        it('opens the tab named in the address', async () => {
            renderTimeline(42, '?tab=not-done');
            expect(await screen.findByRole('tab', { name: /Did not happen/ })).toHaveAttribute('aria-selected', 'true');
            expect(await screen.findByRole('region', { name: 'Did not happen' })).toBeVisible();
        });

        it('says so when nothing waits and nothing failed', async () => {
            apiState.getTimeline.mockResolvedValue(page([recordEvent()]));
            renderTimeline();
            expect(await screen.findByText('Nothing is waiting to run.')).toBeInTheDocument();
            expect(screen.getByText('Nothing failed, was skipped or was cancelled.')).toBeInTheDocument();
        });

        it('reads its own job lines, and the history filters do not change them', async () => {
            Element.prototype.scrollIntoView = vi.fn();
            const user = userEvent.setup();
            renderTimeline();
            await screen.findByText('Coming up');
            await choose(user, 'Type', 'Groups and roles');
            await applyFilters(user);
            await waitFor(() => {
                expect(historyCalls().at(-1)?.[1].kinds).toEqual(['group_joined', 'group_left', 'role_added', 'role_removed']);
            });
            expect(outlookCalls().length).toBeGreaterThan(0);
            for (const [, params] of outlookCalls()) {
                expect(params.kinds).toEqual(['job_planned', 'job_converted', 'job_failed', 'job_skipped', 'job_cancelled', 'trigger_skipped']);
                expect(params.action_id).toBeUndefined();
            }
        });

        it('warns when only the newest job lines were read and counts the lines the viewer may not read', async () => {
            apiState.getTimeline.mockImplementation(async (_userId: number, params: { limit?: number }) => {
                if (params.limit === 200) {
                    return page([recordEvent({ id: 'hidden:1', visible: false, detail: null, kind: 'job_planned' })], 'more');
                }
                return page([recordEvent()]);
            });
            renderTimeline();
            await userEvent.click(await screen.findByRole('tab', { name: /Coming up/ }));
            // Both outlook tabs stay mounted, so the note is in each of them.
            expect((await screen.findAllByText(/older ones may be missing/)).length).toBeGreaterThan(0);
            expect(screen.getAllByText(/lines are hidden from you/).length).toBeGreaterThan(0);
        });
    });

    describe('filters', () => {
        beforeEach(() => {
            // jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
            Element.prototype.scrollIntoView = vi.fn();
        });

        it('waits for Apply Filters, like the other admin lists, and then asks for the kinds of the chosen type', async () => {
            const user = userEvent.setup();
            renderTimeline();
            await screen.findByText(/Updated Weekly check-in/);
            const apply = screen.getByRole('button', { name: 'Apply Filters' });
            expect(apply).toBeDisabled();
            const before = historyCalls().length;

            await choose(user, 'Type', 'Groups and roles');
            expect(historyCalls()).toHaveLength(before);
            expect(apply).toBeEnabled();

            apiState.getTimeline.mockResolvedValue(page([]));
            await applyFilters(user);
            await waitFor(() => {
                expect(historyCalls().at(-1)?.[1].kinds).toEqual(['group_joined', 'group_left', 'role_added', 'role_removed']);
            });
            expect(await screen.findByText('Nothing matches these filters')).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Apply Filters' })).toBeDisabled();

            apiState.getTimeline.mockResolvedValue(page([recordEvent()]));
            await user.click(screen.getByRole('button', { name: 'Show everything' }));
            await waitFor(() => {
                expect(historyCalls().at(-1)?.[1].kinds).toBeUndefined();
            });
        });

        it('has no segmented buttons: the type is a labelled select like on the other lists', async () => {
            renderTimeline();
            await screen.findByText(/Updated Weekly check-in/);
            expect(screen.queryByRole('radio')).not.toBeInTheDocument();
            expect(screen.getAllByLabelText('Type')[0]).toBeInTheDocument();
            expect(screen.getAllByLabelText('Date From')[0]).toBeInTheDocument();
            expect(screen.getAllByLabelText('Date To')[0]).toBeInTheDocument();
        });

        it('reads the type from the URL, so a filtered timeline can be linked', async () => {
            renderTimeline(42, '?view=forms');
            await waitFor(() => {
                expect(historyCalls().at(-1)?.[1].kinds).toEqual([
                    'record_saved',
                    'record_deleted',
                    'record_restored',
                    'record_excluded',
                    'record_included',
                ]);
            });
            expect(await screen.findByDisplayValue('Forms and data')).toBeInTheDocument();
        });

        // F1-P6-A3: the action filter is a filter of the server, not of the loaded page.
        describe('action filter (server filter action_id)', () => {
            const job = (id: number, actionId: number, actionName: string, at: string): ITimelineEvent => ({
                ...jobEvent(id, 'job_planned', { at, refs: { job_id: id, action_id: actionId } }),
                detail: { job: { id, type: 'email', status: 'done' }, description: `Job ${id}`, action: { id: actionId, name: actionName, ref: `action:${actionId}@v1` } },
            });

            beforeEach(() => {
                // jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
                Element.prototype.scrollIntoView = vi.fn();
                apiState.getTimeline.mockImplementation(
                    async (_userId: number, params: { action_id?: number; cursor?: string | null }) => {
                        if (params.action_id === 5) {
                            return params.cursor === 'cursor-5'
                                ? page([job(3, 5, 'Reminder', '2026-11-25T10:00:00.000Z')], null)
                                : page([job(1, 5, 'Reminder', '2026-11-27T10:00:00.000Z')], 'cursor-5');
                        }
                        return page([
                            job(1, 5, 'Reminder', '2026-11-27T10:00:00.000Z'),
                            job(2, 7, 'Nudge', '2026-11-26T10:00:00.000Z'),
                        ]);
                    },
                );
            });

            it('asks the server for the chosen action, pages with the same action_id, and keeps the other choices', async () => {
                const user = userEvent.setup();
                renderTimeline();
                const history = await historyTable();
                expect(await history.findByText(/"Job 2"/)).toBeInTheDocument();
                expect(historyCalls()[0][1].action_id).toBeUndefined();

                await choose(user, 'Action', 'Reminder');
                await applyFilters(user);

                await waitFor(() => expect(historyCalls().at(-1)?.[1]).toEqual(expect.objectContaining({ action_id: 5, cursor: null })));
                // The table is drawn again while the filtered page loads: ask for it again.
                await waitFor(async () => expect((await historyTable()).queryByText(/"Job 2"/)).not.toBeInTheDocument());
                expect((await historyTable()).getByText(/"Job 1"/)).toBeInTheDocument();

                await user.click(await screen.findByRole('button', { name: 'Load older events' }));
                await waitFor(() => expect(historyCalls().at(-1)?.[1]).toEqual(expect.objectContaining({ action_id: 5, cursor: 'cursor-5' })));
                expect(await (await historyTable()).findByText(/"Job 3"/)).toBeInTheDocument();
                expect(await screen.findByTestId('timeline-end')).toBeInTheDocument();

                await user.click(screen.getAllByLabelText('Action')[0]);
                expect(await screen.findByRole('option', { name: 'Nudge', hidden: true })).toBeInTheDocument();
                // What comes next never narrows to the chosen action.
                for (const [, params] of outlookCalls()) expect(params.action_id).toBeUndefined();
            });

            it('asks for the whole timeline again when the filters are reset', async () => {
                const user = userEvent.setup();
                renderTimeline();
                const history = await historyTable();
                await history.findByText(/"Job 2"/);
                await choose(user, 'Action', 'Reminder');
                await applyFilters(user);
                await waitFor(() => expect(historyCalls().at(-1)?.[1].action_id).toBe(5));

                await user.click(screen.getByRole('button', { name: /^Reset$/ }));

                expect(await (await historyTable()).findByText(/"Job 2"/)).toBeInTheDocument();
                expect(historyCalls().at(-1)?.[1].action_id).toBeUndefined();
            });
        });
    });

    describe('details of a line', () => {
        it('opens in the row by keyboard and shows the facts, block and version, without the block key', async () => {
            apiState.getTimeline.mockResolvedValue(page([jobEvent(77, 'job_planned', {}, { status: 'queued', due_at: '2026-11-28T11:00:00.000Z' })]));
            renderTimeline();
            const history = await historyTable();
            const toggle = await history.findByRole('button', { name: 'Show details: Email planned' });
            expect(toggle).toHaveAttribute('aria-expanded', 'false');
            toggle.focus();
            await userEvent.keyboard('{Enter}');
            expect(toggle).toHaveAttribute('aria-expanded', 'true');
            const row = history.getByTestId('timeline-row-job:77:job_planned').closest('tbody') as HTMLElement;
            expect(row).toHaveTextContent('Block 2');
            expect(row).toHaveTextContent('Welcome, version 2');
            expect(row).toHaveTextContent('queued');
            expect(row).not.toHaveTextContent('b-key');
            await userEvent.keyboard('{Enter}');
            expect(toggle).toHaveAttribute('aria-expanded', 'false');
        });

        it('says the block is hidden when the viewer may not see study arms', async () => {
            apiState.getTimeline.mockResolvedValue(
                page([
                    recordEvent({
                        id: 'job:6:planned',
                        kind: 'job_planned',
                        refs: { job_id: 6 },
                        detail: { job: { id: 6, type: 'email', redacted: true }, arm_hidden: true },
                    }),
                ]),
            );
            renderTimeline();
            const history = await historyTable();
            await userEvent.click(await history.findByRole('button', { name: 'Show details: Email planned' }));
            const details = history.getByTestId('timeline-row-job:6:planned').closest('tbody') as HTMLElement;
            expect(details).toHaveTextContent('Hidden (randomized)');
            expect(details).toHaveTextContent('Removed');
        });

        it('opens the entry history, the job and the action history from the opened line', async () => {
            apiState.getTimeline.mockResolvedValue(
                page([
                    recordEvent({ detail: { table: { id: 3, name: 'weekly', display_name: 'Weekly check-in' }, record_id: 99, version: 2 } }),
                    jobEvent(77, 'job_planned', { at: '2026-11-27T10:00:00.000Z' }),
                ]),
            );
            renderTimeline();
            const history = await historyTable();
            await userEvent.click(await history.findByRole('button', { name: 'Show details: Updated Weekly check-in' }));
            await userEvent.click(await screen.findByRole('button', { name: 'Entry history' }));
            expect(screen.getByTestId('data-history-modal')).toHaveTextContent('weekly:99');

            await userEvent.click(history.getByRole('button', { name: 'Show details: Email planned' }));
            await userEvent.click(await screen.findByRole('button', { name: 'Open scheduled job' }));
            expect(screen.getByTestId('job-details-modal')).toHaveTextContent('job:77');
            await userEvent.click(screen.getByRole('button', { name: 'Action history' }));
            expect(screen.getByTestId('history-modal-action')).toHaveTextContent('history:5');
        });

        it('offers only the links the viewer has the right for', async () => {
            apiState.held = new Set([PERMISSIONS.ADMIN_USER_READ]);
            apiState.getTimeline.mockResolvedValue(page([jobEvent(77, 'job_planned')]));
            renderTimeline();
            const history = await historyTable();
            await userEvent.click(await history.findByRole('button', { name: 'Show details: Email planned' }));
            expect(history.getByText('Status now')).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Open scheduled job' })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Action history' })).not.toBeInTheDocument();
        });
    });

    describe('test clock and states', () => {
        it('shows test clock only for test subjects with update right and posts correct bodies', async () => {
            renderTimeline();
            await userEvent.click(await screen.findByRole('button', { name: 'Skip 1 day' }));
            await waitFor(() => {
                expect(apiState.moveTestClock).toHaveBeenCalledWith(42, { advance: '1d' });
            });
            await userEvent.click(screen.getByRole('button', { name: 'Skip 1 week' }));
            expect(apiState.moveTestClock).toHaveBeenCalledWith(42, { advance: '1w' });
            await userEvent.click(screen.getByRole('button', { name: 'Reset clock' }));
            expect(apiState.moveTestClock).toHaveBeenCalledWith(42, { reset: true });
        });

        it('goes back to the users list with the shared back button left of the title', async () => {
            renderTimeline();
            const back = await screen.findByRole('link', { name: 'All users' });
            expect(back).toHaveAttribute('href', '/admin/users');
        });

        it('hides test clock for non-test participants', async () => {
            apiState.getTimeline.mockResolvedValue({ subject: { ...SUBJECT, is_test: false }, events: [recordEvent()], next_cursor: null });
            renderTimeline();
            await screen.findByText(/Updated Weekly check-in/);
            expect(screen.queryByRole('button', { name: 'Skip 1 day' })).not.toBeInTheDocument();
        });

        it('shows participant not found on 404', async () => {
            apiState.getTimeline.mockRejectedValue({ response: { status: 404, data: { error: 'User not found' } } });
            renderTimeline(999);
            expect(await screen.findByText('Participant not found')).toBeInTheDocument();
        });

        it('says so when what comes next cannot be loaded, and still shows the history', async () => {
            apiState.getTimeline.mockImplementation(async (_userId: number, params: { limit?: number }) => {
                if (params.limit === 200) throw { response: { status: 500, data: { error: 'boom' } } };
                return page([recordEvent()]);
            });
            renderTimeline();
            expect(await screen.findByText('Could not load what comes next')).toBeInTheDocument();
            expect(await screen.findByText(/Updated Weekly check-in/)).toBeInTheDocument();
        });
    });
});
