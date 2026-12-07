/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Button, Group } from '@mantine/core';
import { IconCalendarEvent, IconHistory } from '@tabler/icons-react';
import type { ITimelineEvent, ITimelineSubject } from '../../../../../shared';
import { ARMS_HIDDEN_TEXT } from '../../../../../utils/api-error-texts';
import { describeOutcomeReason } from '../../../../../utils/outcome-reasons';
import { describeRevisionRef } from '../../../../../utils/revision-refs';
import {
    describeActor,
    readJobInfo,
    readMembershipName,
    readRecordInfo,
    readTriggerInfo,
} from './timeline-event-text';
import { formatTimelineDateTime, isJobKind, isMembershipKind, isRecordKind, isTriggerKind } from './timeline-utils';
import classes from './UserTimeline.module.css';

/** What a details row may open, and whether the viewer holds the right. */
export interface ITimelineDetailLinks {
    canOpenRecord: boolean;
    canOpenJob: boolean;
    canOpenMembership: boolean;
    canOpenActionHistory: boolean;
    onOpenRecord: (tableName: string, recordId: number) => void;
    onOpenJob: (jobId: number) => void;
    onOpenMembership: () => void;
    onOpenActionHistory: (actionId: number, title: string) => void;
}

interface IUserTimelineRowDetailsProps extends ITimelineDetailLinks {
    event: ITimelineEvent;
    subject: ITimelineSubject;
}

function factRows(event: ITimelineEvent, subject: ITimelineSubject): [string, ReactNode][] {
    const rows: [string, ReactNode][] = [['When', formatTimelineDateTime(event.at)]];
    const actor = describeActor(event);

    if (isJobKind(event.kind)) {
        const job = readJobInfo(event);
        if (job !== null) {
            if (job.name !== undefined) rows.push(['Name', job.name]);
            const version = job.actionRef?.match(/@v(\d+)$/)?.[1];
            if (job.actionName !== undefined) {
                rows.push(['Action', version !== undefined ? `${job.actionName}, version ${version}` : job.actionName]);
            } else if (job.actionRef !== undefined) {
                rows.push(['Action', describeRevisionRef(job.actionRef)]);
            }
            if (job.armHidden) rows.push(['Block', ARMS_HIDDEN_TEXT]);
            else if (job.blockNumber !== undefined) rows.push(['Block', `Block ${job.blockNumber}`]);
            if (job.plannedAt !== undefined) rows.push(['Planned', formatTimelineDateTime(job.plannedAt)]);
            if (job.dueAt !== undefined) rows.push(['Due', formatTimelineDateTime(job.dueAt)]);
            if (job.executedAt !== undefined) rows.push(['Done', formatTimelineDateTime(job.executedAt)]);
            if (job.status !== undefined) rows.push(['Status now', job.status]);
            if (job.reason !== undefined) rows.push(['Why', describeOutcomeReason(job.reason)]);
            if (job.redacted) rows.push(['Content', 'Removed']);
        }
    } else if (isTriggerKind(event.kind)) {
        const trigger = readTriggerInfo(event);
        if (trigger.actionName !== undefined) rows.push(['Action', trigger.actionName]);
        if (trigger.reason !== undefined) rows.push(['Why', describeOutcomeReason(trigger.reason)]);
    } else if (isRecordKind(event.kind)) {
        const record = readRecordInfo(event);
        if (record !== null) {
            if (record.tableLabel !== undefined) rows.push(['Data table', record.tableLabel]);
            if (record.version !== undefined) rows.push(['Version', String(record.version)]);
            if (record.ownerUserId !== subject.user_id && record.ownerLabel !== undefined) rows.push(['For', record.ownerLabel]);
            if (record.reason !== undefined) rows.push(['Reason', record.reason]);
        }
    } else if (isMembershipKind(event.kind)) {
        rows.push([event.kind.startsWith('group_') ? 'Group' : 'Role', readMembershipName(event)]);
    }
    if (actor !== undefined) rows.push(['Who', actor.charAt(0).toUpperCase() + actor.slice(1)]);
    return rows;
}

/** The facts of one event, opened in place under its row, and the history windows the viewer may open. */
export function UserTimelineRowDetails({
    event,
    subject,
    canOpenRecord,
    canOpenJob,
    canOpenMembership,
    canOpenActionHistory,
    onOpenRecord,
    onOpenJob,
    onOpenMembership,
    onOpenActionHistory,
}: IUserTimelineRowDetailsProps) {
    const record = isRecordKind(event.kind) ? readRecordInfo(event) : null;
    const actionId = event.refs.action_id;
    const actionName = readJobInfo(event)?.actionName ?? readTriggerInfo(event).actionName;

    const links: ReactNode[] = [];
    if (record?.tableName !== undefined && record.recordId !== undefined && canOpenRecord) {
        const { tableName, recordId } = record;
        links.push(
            <Button key="record" variant="light" size="xs" leftSection={<IconHistory size={14} />} onClick={() => { onOpenRecord(tableName, recordId); }}>
                Entry history
            </Button>,
        );
    }
    if (event.refs.job_id !== undefined && canOpenJob) {
        const jobId = event.refs.job_id;
        links.push(
            <Button key="job" variant="light" size="xs" leftSection={<IconCalendarEvent size={14} />} onClick={() => { onOpenJob(jobId); }}>
                Open scheduled job
            </Button>,
        );
    }
    if (isMembershipKind(event.kind) && canOpenMembership) {
        links.push(
            <Button key="membership" variant="light" size="xs" leftSection={<IconHistory size={14} />} onClick={onOpenMembership}>
                Group and role history
            </Button>,
        );
    }
    if (actionId !== undefined && canOpenActionHistory) {
        links.push(
            <Button
                key="action"
                variant="light"
                size="xs"
                leftSection={<IconHistory size={14} />}
                onClick={() => { onOpenActionHistory(actionId, actionName ?? `Action ${actionId}`); }}
            >
                Action history
            </Button>,
        );
    }

    return (
        <div className={classes.details}>
            <dl className={classes.facts}>
                {factRows(event, subject).map(([label, value]) => (
                    <div key={label} className={classes.fact}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
            {links.length > 0 && (
                <Group gap="xs" mt="xs">
                    {links}
                </Group>
            )}
        </div>
    );
}
