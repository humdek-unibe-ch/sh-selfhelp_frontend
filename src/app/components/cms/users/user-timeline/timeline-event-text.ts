/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ITimelineEvent } from '../../../../../shared';
import { describeOutcomeReason } from '../../../../../utils/outcome-reasons';

type TDetail = Record<string, unknown>;

function asObject(value: unknown): TDetail | null {
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as TDetail) : null;
}

function asString(value: unknown): string | undefined {
    return typeof value === 'string' && value !== '' ? value : undefined;
}

interface ITimelineJobInfo {
    id?: number;
    noun: string;
    type?: string;
    status?: string;
    reason?: string;
    plannedAt?: string;
    dueAt?: string;
    executedAt?: string;
    redacted: boolean;
    /** The job's own name, left out when it is only the default "Job". */
    name?: string;
    actionName?: string;
    actionRef?: string;
    /** 1-based number of the block the job came from, when the action has more than one. */
    blockNumber?: number;
    armHidden: boolean;
}

const JOB_NOUNS: Record<string, string> = {
    email: 'Email',
    notification: 'Push notification',
    push: 'Push notification',
    task: 'Task',
};

export function readJobInfo(event: ITimelineEvent): ITimelineJobInfo | null {
    const detail = asObject(event.detail);
    if (detail === null) return null;
    const job = asObject(detail.job);
    const action = asObject(detail.action);
    const position = asObject(detail.position);
    const type = asString(job?.type);
    const baseNoun = type !== undefined ? (JOB_NOUNS[type] ?? type.charAt(0).toUpperCase() + type.slice(1)) : 'Job';
    const isReminder = job?.reminder === true;
    const description = asString(detail.description);
    const arm = Array.isArray(detail.arm) ? detail.arm : [];
    return {
        id: typeof job?.id === 'number' ? job.id : undefined,
        noun: isReminder ? `Reminder ${baseNoun.toLowerCase()}` : baseNoun,
        type,
        status: asString(job?.status),
        reason: asString(job?.reason),
        plannedAt: asString(job?.planned_at),
        dueAt: asString(job?.due_at),
        executedAt: asString(job?.executed_at),
        redacted: job?.redacted === true,
        name: description !== undefined && description !== 'Job' ? description : undefined,
        actionName: asString(action?.name),
        actionRef: asString(action?.ref),
        blockNumber: arm.length > 0 && typeof position?.block === 'number' ? position.block + 1 : undefined,
        armHidden: detail.arm_hidden === true,
    };
}

interface ITimelineRecordInfo {
    tableName?: string;
    tableLabel?: string;
    recordId?: number;
    version?: number;
    reason?: string;
    enteredOnBehalf: boolean;
    ownerUserId?: number;
    ownerLabel?: string;
}

export function readRecordInfo(event: ITimelineEvent): ITimelineRecordInfo | null {
    const detail = asObject(event.detail);
    if (detail === null) return null;
    const table = asObject(detail.table);
    const owner = asObject(detail.owner);
    return {
        tableName: asString(table?.name),
        tableLabel: asString(table?.display_name) ?? asString(table?.name),
        recordId: typeof detail.record_id === 'number' ? detail.record_id : undefined,
        version: typeof detail.version === 'number' ? detail.version : undefined,
        reason: asString(detail.reason),
        enteredOnBehalf: detail.entered_on_behalf === true,
        ownerUserId: typeof owner?.user_id === 'number' ? owner.user_id : undefined,
        ownerLabel: asString(owner?.label),
    };
}

export function readMembershipName(event: ITimelineEvent): string {
    const detail = asObject(event.detail);
    return asString(asObject(detail?.group)?.name) ?? asString(asObject(detail?.role)?.name) ?? '';
}

export function readTriggerInfo(event: ITimelineEvent): { actionName?: string; reason?: string } {
    const detail = asObject(event.detail);
    return {
        actionName: asString(asObject(detail?.action)?.name),
        reason: asString(detail?.reason),
    };
}

/** Who did it, in words, or undefined when the system did it on its own. */
export function describeActor(event: ITimelineEvent): string | undefined {
    if (event.actor.kind === 'job') return 'by a scheduled job';
    if (event.actor.kind === 'system') return undefined;
    const label = event.actor.label;
    if (label === null || label === '') return undefined;
    return event.actor.kind === 'on_behalf' ? `entered for them by ${label}` : `by ${label}`;
}

interface ITimelineEventText {
    headline: string;
    /** Short facts shown under the headline: the action, why, when it is due, who did it. */
    secondary: string[];
}

/** The line of an event in the researcher's words. Hidden lines keep the server's neutral title. */
export function describeTimelineEvent(event: ITimelineEvent, formatDate: (iso: string) => string): ITimelineEventText {
    if (!event.visible) return { headline: event.title, secondary: [] };

    if (event.kind.startsWith('job_')) {
        const job = readJobInfo(event);
        const noun = job?.noun ?? 'Job';
        const secondary: string[] = [];
        if (job?.name !== undefined) secondary.push(`"${job.name}"`);
        if (job?.actionName !== undefined) secondary.push(`action ${job.actionName}`);
        const reason = job?.reason !== undefined ? describeOutcomeReason(job.reason) : undefined;
        switch (event.kind) {
            case 'job_planned':
                if (job?.status === 'queued' && job.dueAt !== undefined) secondary.push(`due ${formatDate(job.dueAt)}`);
                return { headline: `${noun} planned`, secondary };
            case 'job_sent':
                return { headline: job?.type === 'task' ? 'Task done' : `${noun} sent`, secondary };
            case 'job_failed':
                if (reason !== undefined) secondary.push(reason);
                return { headline: `${noun} failed`, secondary };
            case 'job_skipped':
                if (reason !== undefined) secondary.push(reason);
                return { headline: job?.type === 'task' ? 'Task not run' : `${noun} not sent`, secondary };
            case 'job_cancelled':
                if (reason !== undefined) secondary.push(reason);
                return { headline: `${noun} cancelled`, secondary };
            case 'job_converted':
                return { headline: `${noun} texts updated to the newer action version`, secondary };
            default:
                return { headline: event.title, secondary };
        }
    }

    if (event.kind === 'trigger_skipped') {
        const trigger = readTriggerInfo(event);
        const secondary: string[] = [];
        if (trigger.actionName !== undefined) secondary.push(`action ${trigger.actionName}`);
        if (trigger.reason !== undefined) secondary.push(describeOutcomeReason(trigger.reason));
        return { headline: 'Action planned nothing', secondary };
    }

    if (event.kind.startsWith('record_')) {
        const record = readRecordInfo(event);
        const table = record?.tableLabel ?? 'an entry';
        const secondary: string[] = [];
        const actor = describeActor(event);
        if (actor !== undefined) secondary.push(actor);
        if (record?.reason !== undefined) secondary.push(record.reason);
        const headlines: Record<string, string> = {
            record_saved: record?.version !== undefined && record.version > 1 ? `Updated ${table}` : `Saved ${table}`,
            record_deleted: `Deleted an entry of ${table}`,
            record_restored: `Restored an entry of ${table}`,
            record_excluded: `Excluded an entry of ${table} from the data`,
            record_included: `Included an entry of ${table} in the data again`,
        };
        return { headline: headlines[event.kind] ?? event.title, secondary };
    }

    const name = readMembershipName(event);
    // Without a name (a blinded group change) the server's neutral title is the whole truth: keep it.
    if (name === '') return { headline: event.title, secondary: [] };
    const actor = describeActor(event);
    const secondary = actor !== undefined ? [actor] : [];
    const membershipHeadlines: Record<string, string> = {
        group_joined: `Joined group ${name}`,
        group_left: `Left group ${name}`,
        role_added: `Got role ${name}`,
        role_removed: `Lost role ${name}`,
    };
    return { headline: membershipHeadlines[event.kind] ?? event.title, secondary };
}
