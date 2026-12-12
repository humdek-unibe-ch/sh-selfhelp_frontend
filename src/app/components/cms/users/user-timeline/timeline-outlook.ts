/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ITimelineEvent, ITimelineSubject } from '../../../../../shared';
import { describeOutcomeReason } from '../../../../../utils/outcome-reasons';
import { describeTimelineEvent, readJobInfo, readTriggerInfo } from './timeline-event-text';
import { formatTimelineDateTime } from './timeline-utils';

export interface IOutlookItem {
    id: string;
    event: ITimelineEvent;
    /** The time the item is about: when it is due, or when it did not happen. */
    at: string;
    headline: string;
    /** Action and name, dimmed under the headline. */
    facts: string[];
    /** Why it did not happen, as a sentence. */
    reason?: string;
    overdue: boolean;
}

export interface ITimelineOutlook {
    upcoming: IOutlookItem[];
    notDone: IOutlookItem[];
    /** Lines the viewer may not read; they are counted, not placed in a list. */
    hiddenCount: number;
}

const WAITING_STATUSES = new Set(['queued', 'running']);
const NOT_DONE_KINDS = new Set(['job_failed', 'job_skipped', 'job_cancelled', 'trigger_skipped']);

/** "Now" for this participant: a test participant's clock runs ahead of the real time. */
export function participantNow(subject: ITimelineSubject, realNowMs: number): number {
    return realNowMs + subject.test_clock_offset_seconds * 1000;
}

function jobFacts(event: ITimelineEvent): { facts: string[]; noun: string; dueAt?: string; status?: string } {
    const job = readJobInfo(event);
    const facts: string[] = [];
    if (job?.name !== undefined) facts.push(`"${job.name}"`);
    if (job?.actionName !== undefined) facts.push(`action ${job.actionName}`);
    return { facts, noun: job?.noun ?? 'Job', dueAt: job?.dueAt, status: job?.status };
}

/**
 * What waits and what did not happen, from the job and trigger lines. Every job line carries the job's
 * current status and due time, so the newest line of a job tells whether it still waits.
 */
export function buildOutlook(events: ITimelineEvent[], subject: ITimelineSubject, realNowMs: number): ITimelineOutlook {
    const now = participantNow(subject, realNowMs);
    const seenJobs = new Set<number>();
    const upcoming: IOutlookItem[] = [];
    const notDone: IOutlookItem[] = [];
    let hiddenCount = 0;

    const newestFirst = [...events].sort((a, b) => b.at.localeCompare(a.at));
    for (const event of newestFirst) {
        if (!event.visible) {
            hiddenCount += 1;
            continue;
        }

        if (event.kind === 'trigger_skipped') {
            const trigger = readTriggerInfo(event);
            notDone.push({
                id: event.id,
                event,
                at: event.at,
                headline: 'Action planned nothing',
                facts: trigger.actionName !== undefined ? [`action ${trigger.actionName}`] : [],
                reason: trigger.reason !== undefined ? describeOutcomeReason(trigger.reason) : undefined,
                overdue: false,
            });
            continue;
        }

        const jobId = event.refs.job_id;
        const { facts, noun, dueAt, status } = jobFacts(event);

        if (NOT_DONE_KINDS.has(event.kind)) {
            const job = readJobInfo(event);
            notDone.push({
                id: event.id,
                event,
                at: event.at,
                headline: describeTimelineEvent(event, formatTimelineDateTime).headline,
                facts,
                reason: job?.reason !== undefined ? describeOutcomeReason(job.reason) : undefined,
                overdue: false,
            });
            continue;
        }

        // job_planned or job_converted: the newest line of a job says where the job stands now.
        if (jobId === undefined || seenJobs.has(jobId)) continue;
        seenJobs.add(jobId);
        if (status === 'delivery_unknown') {
            notDone.push({ id: event.id, event, at: event.at, headline: `${noun}: delivery unknown`, facts, overdue: false });
        } else if (status !== undefined && WAITING_STATUSES.has(status) && dueAt !== undefined) {
            upcoming.push({
                id: event.id,
                event,
                at: dueAt,
                headline: noun,
                facts,
                overdue: Date.parse(dueAt) <= now,
            });
        }
    }

    upcoming.sort((a, b) => a.at.localeCompare(b.at));
    return { upcoming, notDone, hiddenCount };
}
