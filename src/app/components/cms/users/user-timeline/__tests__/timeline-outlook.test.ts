/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ITimelineEvent, ITimelineSubject } from '../../../../../../shared';
import { buildOutlook, participantNow } from '../timeline-outlook';
import { formatRelativeTime } from '../timeline-utils';

const NOW = Date.parse('2026-12-04T12:00:00.000Z');
const HOUR = 3_600_000;

const subject: ITimelineSubject = { user_id: 1, label: 'P', is_test: false, test_clock_offset_seconds: 0 };

function jobLine(id: number, kind: ITimelineEvent['kind'], at: string, job: Record<string, unknown>, visible = true): ITimelineEvent {
    return {
        id: `job:${id}:${kind}:${at}`,
        at,
        kind,
        actor: { user_id: null, label: null, kind: 'system' },
        refs: { job_id: id, action_id: 5 },
        title: 'server title',
        detail: { job: { id, type: 'email', ...job }, description: 'Job', action: { id: 5, name: 'Welcome', ref: 'action:5@v1' } },
        links: {},
        visible,
    };
}

describe('timeline outlook', () => {
    beforeEach(() => {
        vi.stubEnv('TZ', 'UTC');
    });

    it('lists a waiting job once, by its newest line, soonest first', () => {
        const due = new Date(NOW + 3 * HOUR).toISOString();
        const events = [
            jobLine(1, 'job_converted', '2026-12-03T12:56:00.000Z', { status: 'queued', due_at: due }),
            jobLine(1, 'job_planned', '2026-12-03T12:54:00.000Z', { status: 'queued', due_at: due }),
            jobLine(2, 'job_planned', '2026-12-03T10:00:00.000Z', { status: 'queued', due_at: new Date(NOW + HOUR).toISOString() }),
        ];
        const { upcoming } = buildOutlook(events, subject, NOW);
        expect(upcoming.map((item) => item.event.refs.job_id)).toEqual([2, 1]);
        expect(upcoming.every((item) => !item.overdue)).toBe(true);
    });

    it('marks a job overdue by the participant clock, not the real one', () => {
        const due = new Date(NOW + 5 * HOUR).toISOString();
        const events = [jobLine(1, 'job_planned', '2026-12-03T12:54:00.000Z', { status: 'queued', due_at: due })];
        expect(buildOutlook(events, subject, NOW).upcoming[0].overdue).toBe(false);
        const ahead = { ...subject, test_clock_offset_seconds: 6 * 3600 };
        expect(participantNow(ahead, NOW)).toBe(NOW + 6 * HOUR);
        expect(buildOutlook(events, ahead, NOW).upcoming[0].overdue).toBe(true);
    });

    it('leaves out jobs that are done and puts delivery_unknown among what did not happen', () => {
        const events = [
            jobLine(1, 'job_planned', '2026-12-03T10:00:00.000Z', { status: 'done', due_at: '2026-12-03T10:00:00.000Z' }),
            jobLine(2, 'job_planned', '2026-12-03T11:00:00.000Z', { status: 'delivery_unknown', due_at: '2026-12-03T11:00:00.000Z' }),
        ];
        const { upcoming, notDone } = buildOutlook(events, subject, NOW);
        expect(upcoming).toHaveLength(0);
        expect(notDone.map((item) => item.headline)).toEqual(['Email: delivery unknown']);
    });

    it('gives a failed or cancelled job its reason in words, newest first', () => {
        const events = [
            jobLine(3, 'job_cancelled', '2026-12-03T09:00:00.000Z', { status: 'cancelled', reason: 'paused' }),
            jobLine(4, 'job_failed', '2026-12-03T11:00:00.000Z', { status: 'failed', reason: 'paused' }),
        ];
        const { notDone } = buildOutlook(events, subject, NOW);
        expect(notDone.map((item) => item.headline)).toEqual(['Email failed', 'Email cancelled']);
        expect(notDone[0].reason).toBe('The action is paused.');
    });

    it('counts lines the viewer may not read and places none of them', () => {
        const events = [jobLine(5, 'job_planned', '2026-12-03T09:00:00.000Z', { status: 'queued', due_at: new Date(NOW + HOUR).toISOString() }, false)];
        const outlook = buildOutlook(events, subject, NOW);
        expect(outlook.hiddenCount).toBe(1);
        expect(outlook.upcoming).toHaveLength(0);
        expect(outlook.notDone).toHaveLength(0);
    });
});

describe('formatRelativeTime', () => {
    it('says how long ago or until in the largest fitting unit', () => {
        expect(formatRelativeTime(new Date(NOW - 3 * HOUR).toISOString(), NOW)).toBe('3 hours ago');
        expect(formatRelativeTime(new Date(NOW + 2 * 86_400_000).toISOString(), NOW)).toBe('in 2 days');
        expect(formatRelativeTime(new Date(NOW + 10 * 60_000).toISOString(), NOW)).toBe('in 10 minutes');
    });
});
