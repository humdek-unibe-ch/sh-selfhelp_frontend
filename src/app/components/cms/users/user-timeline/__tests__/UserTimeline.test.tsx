/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { IUserTimelineData, ITimelineEvent } from '../../../../../../shared';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';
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

describe('UserTimelinePage', () => {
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

    it('groups events on two days with headings newest first and shows titles', async () => {
        apiState.getTimeline.mockResolvedValue(
            page([
                recordEvent({ id: 'a', at: '2026-11-27T12:00:00.000Z', title: 'Newer day event' }),
                recordEvent({ id: 'b', at: '2026-11-26T12:00:00.000Z', title: 'Older day event' }),
            ]),
        );
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(screen.getByText('Newer day event')).toBeInTheDocument();
        });
        const headings = screen.getAllByRole('heading', { level: 3 });
        expect(headings[0]).toHaveTextContent('27');
        expect(headings[1]).toHaveTextContent('26');
        expect(screen.getByText('Older day event')).toBeInTheDocument();
    });

    it('renders causal chains with expand/collapse and keeps unloaded parents top-level', async () => {
        const record = recordEvent({
            id: 'rec:1',
            title: 'Record save',
            links: { causes: ['job:1:planned', 'job:2:planned', 'job:4:planned'] },
        });
        const job1 = recordEvent({
            id: 'job:1:planned',
            kind: 'job_planned',
            title: 'Planned the email "Reminder"',
            at: '2026-11-27T11:00:00.000Z',
            links: { caused_by: 'rec:1', causes: ['job:3:planned'] },
            detail: {
                job: { id: 1, planned_at: '2026-11-27T11:00:00.000Z', due_at: '2026-11-28T11:00:00.000Z', reason: 'paused' },
                action: { id: 5, name: 'Reminder', ref: 'action:5@v1' },
                arm: ['arm_a'],
                arm_hidden: false,
            },
            refs: { job_id: 1, action_id: 5 },
        });
        const job2 = recordEvent({
            id: 'job:2:planned',
            kind: 'job_planned',
            title: 'Planned second job',
            at: '2026-11-27T10:30:00.000Z',
            links: { caused_by: 'rec:1' },
            refs: { job_id: 2 },
            detail: { job: { id: 2, planned_at: '2026-11-27T10:30:00.000Z' } },
        });
        const job4 = recordEvent({
            id: 'job:4:planned',
            kind: 'job_planned',
            title: 'Planned fourth job',
            at: '2026-11-27T10:20:00.000Z',
            links: { caused_by: 'rec:1' },
            refs: { job_id: 4 },
            detail: { job: { id: 4 } },
        });
        const reminder = recordEvent({
            id: 'job:3:planned',
            kind: 'job_planned',
            title: 'Planned reminder',
            at: '2026-11-27T10:00:00.000Z',
            links: { caused_by: 'job:1:planned' },
            refs: { job_id: 3 },
            detail: { job: { id: 3, planned_at: '2026-11-27T10:00:00.000Z' } },
        });
        const orphan = recordEvent({
            id: 'job:9:planned',
            kind: 'job_planned',
            title: 'Orphan job',
            links: { caused_by: 'record:missing' },
            refs: { job_id: 9 },
            detail: { job: { id: 9 } },
        });
        apiState.getTimeline.mockResolvedValue(page([record, job1, job2, job4, reminder, orphan]));
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(screen.getByText('Record save')).toBeInTheDocument();
        });
        const toggle = screen.getByRole('button', { name: /Show 4 linked events/i });
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByText('Planned reminder')).toBeInTheDocument();
        expect(screen.getByText('Orphan job')).toBeInTheDocument();
    });

    it('draws hidden lines muted without detail or click', async () => {
        apiState.getTimeline.mockResolvedValue(
            page([
                recordEvent({
                    id: 'hidden:1',
                    visible: false,
                    title: 'A record in a table you cannot read',
                    detail: null,
                }),
            ]),
        );
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(screen.getByText('A record in a table you cannot read')).toBeInTheDocument();
        });
        const hidden = screen.getByTestId('timeline-event-hidden:1');
        expect(hidden).toHaveAttribute('data-visible', 'false');
        expect(screen.queryByRole('button', { name: /A record in a table you cannot read/i })).not.toBeInTheDocument();
    });

    it('shows on behalf wording on record cards', async () => {
        apiState.getTimeline.mockResolvedValue(
            page([
                recordEvent({
                    actor: { user_id: 7, label: 'Interviewer Bob', kind: 'on_behalf' },
                    detail: {
                        table: { id: 3, name: 'weekly', display_name: 'Weekly check-in' },
                        record_id: 10,
                        version: 1,
                        entered_on_behalf: true,
                        owner: { user_id: 42, label: 'Alex Example' },
                    },
                }),
            ]),
        );
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(screen.getByText(/on behalf by Interviewer Bob/i)).toBeInTheDocument();
        });
    });

    it('shows job card arm, times, skipped reason, hidden arm and redacted content', async () => {
        apiState.getTimeline.mockResolvedValue(
            page([
                recordEvent({
                    id: 'job:5:skipped',
                    kind: 'job_skipped',
                    title: 'Skipped the email "Nudge"',
                    detail: {
                        job: {
                            id: 5,
                            planned_at: '2026-11-27T12:00:00.000Z',
                            due_at: '2026-11-27T13:00:00.000Z',
                            reason: 'paused',
                            redacted: false,
                        },
                        action: { id: 2, name: 'Nudge', ref: 'action:2@v3' },
                        arm: ['treatment'],
                        arm_hidden: false,
                    },
                    refs: { job_id: 5, action_id: 2 },
                }),
                recordEvent({
                    id: 'job:6:hidden',
                    kind: 'job_planned',
                    title: 'Hidden arm job',
                    detail: {
                        job: { id: 6, planned_at: '2026-11-27T12:00:00.000Z', redacted: true },
                        arm_hidden: true,
                    },
                    refs: { job_id: 6 },
                }),
            ]),
        );
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(screen.getByText(/Arm: treatment/i)).toBeInTheDocument();
        });
        expect(screen.getByText(/Skipped: The action is paused/i)).toBeInTheDocument();
        expect(screen.getByText('Hidden (randomized)')).toBeInTheDocument();
        expect(screen.getByText('Content removed')).toBeInTheDocument();
    });

    it('sends kind chips as kinds= to the API', async () => {
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(apiState.getTimeline).toHaveBeenCalled();
        });
        await userEvent.click(screen.getByRole('checkbox', { name: /Filter record saved/i }));
        await waitFor(() => {
            const last = apiState.getTimeline.mock.calls.at(-1);
            expect(last?.[1]?.kinds).toEqual(['record_saved']);
        });
    });

    it('loads the next page once per cursor and shows end text', async () => {
        apiState.getTimeline.mockImplementation(async (_userId: number, params: { cursor?: string | null }) => {
            if (params?.cursor === 'cursor-2') {
                return page([recordEvent({ id: 'p2', title: 'Page two' })], null);
            }
            return page([recordEvent({ id: 'p1', title: 'Page one' })], 'cursor-2');
        });
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(screen.getByText('Page one')).toBeInTheDocument();
        });
        const loadMore = await screen.findByRole('button', { name: /Load more/i });
        await userEvent.click(loadMore);
        await waitFor(() => {
            expect(screen.getByText('Page two')).toBeInTheDocument();
        });
        expect(apiState.getTimeline).toHaveBeenCalledTimes(2);
        expect(apiState.getTimeline.mock.calls[1]?.[1]?.cursor).toBe('cursor-2');
        expect(apiState.getTimeline).toHaveBeenCalledTimes(2);
        await waitFor(() => {
            expect(screen.getByTestId('timeline-end')).toBeInTheDocument();
        });
    });

    // F1-P6-A3: the action filter is a filter of the server, not of the loaded page.
    describe('action filter (server filter action_id)', () => {
        const job = (id: number, actionId: number, actionName: string, at: string): ITimelineEvent =>
            recordEvent({
                id: `job:${id}:planned`,
                kind: 'job_planned',
                at,
                title: `Planned job ${id}`,
                refs: { job_id: id, action_id: actionId },
                detail: { job: { id }, action: { id: actionId, name: actionName, ref: `action:${actionId}@v1` } },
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
            renderWithProviders(<UserTimelinePage userId={42} />);
            expect(await screen.findByText('Planned job 2')).toBeInTheDocument();
            expect(apiState.getTimeline.mock.calls[0]?.[1]?.action_id).toBeUndefined();

            await user.click(screen.getAllByLabelText('Action')[0]);
            await user.click(await screen.findByRole('option', { name: 'Reminder', hidden: true }));

            // The request carries the chosen action; the other action's line is gone because the server left it out.
            await waitFor(() =>
                expect(apiState.getTimeline).toHaveBeenLastCalledWith(42, expect.objectContaining({ action_id: 5, cursor: null })),
            );
            await waitFor(() => expect(screen.queryByText('Planned job 2')).not.toBeInTheDocument());
            expect(screen.getByText('Planned job 1')).toBeInTheDocument();

            // The next page uses the cursor the server returned, with the same action_id.
            await user.click(await screen.findByRole('button', { name: /Load more/i }));
            await waitFor(() =>
                expect(apiState.getTimeline).toHaveBeenLastCalledWith(
                    42,
                    expect.objectContaining({ action_id: 5, cursor: 'cursor-5' }),
                ),
            );
            expect(await screen.findByText('Planned job 3')).toBeInTheDocument();
            // The end text follows the server: no next cursor.
            expect(await screen.findByTestId('timeline-end')).toBeInTheDocument();

            // The choices stay although the loaded lines name one action only.
            await user.click(screen.getAllByLabelText('Action')[0]);
            expect(await screen.findByRole('option', { name: 'Nudge', hidden: true })).toBeInTheDocument();
        });

        it('asks for the whole timeline again when the filters are reset', async () => {
            const user = userEvent.setup();
            renderWithProviders(<UserTimelinePage userId={42} />);
            await screen.findByText('Planned job 2');
            await user.click(screen.getAllByLabelText('Action')[0]);
            await user.click(await screen.findByRole('option', { name: 'Reminder', hidden: true }));
            await waitFor(() => expect(apiState.getTimeline.mock.calls.at(-1)?.[1]?.action_id).toBe(5));

            await user.click(screen.getByRole('button', { name: /^Reset$/ }));

            expect(await screen.findByText('Planned job 2')).toBeInTheDocument();
            expect(apiState.getTimeline.mock.calls.at(-1)?.[1]?.action_id).toBeUndefined();
        });
    });

    it('opens modals for record, job and action link clicks', async () => {
        apiState.getTimeline.mockResolvedValue(
            page([
                recordEvent({
                    detail: {
                        table: { id: 3, name: 'weekly', display_name: 'Weekly check-in' },
                        record_id: 99,
                        version: 2,
                    },
                }),
                recordEvent({
                    id: 'job:77:planned',
                    kind: 'job_planned',
                    title: 'Open job',
                    refs: { job_id: 77, action_id: 4 },
                    detail: { job: { id: 77 }, action: { id: 4, name: 'Follow-up', ref: 'action:4@v2' } },
                }),
            ]),
        );
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(screen.getByText(/Updated a record/i)).toBeInTheDocument();
        });
        await userEvent.click(screen.getByTestId('timeline-card-record:10@v1'));
        expect(screen.getByTestId('data-history-modal')).toHaveTextContent('weekly:99');
        await userEvent.click(screen.getByTestId('timeline-card-job:77:planned'));
        expect(screen.getByTestId('job-details-modal')).toHaveTextContent('job:77');
        await userEvent.click(screen.getByText('Action history'));
        expect(screen.getByTestId('history-modal-action')).toHaveTextContent('history:4');
    });

    it('opens a card from the keyboard: Tab reaches its open button, Enter opens the record history', async () => {
        apiState.getTimeline.mockResolvedValue(
            page([
                recordEvent({
                    detail: {
                        table: { id: 3, name: 'weekly', display_name: 'Weekly check-in' },
                        record_id: 99,
                        version: 2,
                    },
                }),
            ]),
        );
        renderWithProviders(<UserTimelinePage userId={42} />);
        const openButton = await screen.findByRole('button', { name: /^Open: / });
        openButton.focus();
        expect(openButton).toHaveFocus();
        await userEvent.keyboard('{Enter}');
        expect(screen.getByTestId('data-history-modal')).toHaveTextContent('weekly:99');
    });

    it('does not nest buttons: the card holds the action link next to its one open button', async () => {
        apiState.getTimeline.mockResolvedValue(
            page([
                recordEvent({
                    id: 'job:77:planned',
                    kind: 'job_planned',
                    title: 'Open job',
                    refs: { job_id: 77, action_id: 4 },
                    detail: { job: { id: 77 }, action: { id: 4, name: 'Follow-up', ref: 'action:4@v2' } },
                }),
            ]),
        );
        renderWithProviders(<UserTimelinePage userId={42} />);
        const card = await screen.findByTestId('timeline-card-job:77:planned');
        const buttons = card.querySelectorAll('button');
        expect(buttons).toHaveLength(2);
        buttons.forEach((button) => expect(button.parentElement?.closest('button')).toBeNull());
    });

    it('shows test clock only for test subjects with update right and posts correct bodies', async () => {
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(screen.getByRole('button', { name: 'Skip 1 day' })).toBeInTheDocument();
        });
        await userEvent.click(screen.getByRole('button', { name: 'Skip 1 day' }));
        await waitFor(() => {
            expect(apiState.moveTestClock).toHaveBeenCalledWith(42, { advance: '1d' });
        });
        await userEvent.click(screen.getByRole('button', { name: 'Skip 1 week' }));
        expect(apiState.moveTestClock).toHaveBeenCalledWith(42, { advance: '1w' });
        await userEvent.click(screen.getByRole('button', { name: 'Reset clock' }));
        expect(apiState.moveTestClock).toHaveBeenCalledWith(42, { reset: true });
    });

    it('hides test clock for non-test participants', async () => {
        apiState.getTimeline.mockResolvedValue({
            subject: { ...SUBJECT, is_test: false },
            events: [recordEvent()],
            next_cursor: null,
        });
        renderWithProviders(<UserTimelinePage userId={42} />);
        await waitFor(() => {
            expect(screen.queryByRole('button', { name: 'Skip 1 day' })).not.toBeInTheDocument();
        });
    });

    it('shows participant not found on 404', async () => {
        apiState.getTimeline.mockRejectedValue({ response: { status: 404, data: { error: 'User not found' } } });
        renderWithProviders(<UserTimelinePage userId={999} />);
        await waitFor(() => {
            expect(screen.getByText('Participant not found')).toBeInTheDocument();
        });
    });
});