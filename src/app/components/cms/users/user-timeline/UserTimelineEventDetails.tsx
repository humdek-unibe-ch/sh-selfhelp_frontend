/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Anchor, Badge, Group, Stack, Text } from '@mantine/core';
import type { ITimelineEvent, ITimelineSubject } from '../../../../../shared';
import { ARMS_HIDDEN_TEXT } from '../../../../../utils/api-error-texts';
import { describeOutcomeReason } from '../../../../../utils/outcome-reasons';
import { describeRevisionRef } from '../../../../../utils/revision-refs';
import {
    formatTimelineLocalTime,
    isJobKind,
    isMembershipKind,
    isRecordKind,
    isTriggerKind,
} from './timeline-utils';
import { getTimelineKindMeta, HIDDEN_LINE_ICON } from './timeline-kind-config';
import classes from './UserTimeline.module.css';

function readRecordDetail(detail: Record<string, unknown> | null) {
    if (detail === null) return null;
    const table = detail.table;
    const owner = detail.owner;
    return {
        tableLabel:
            table !== null && typeof table === 'object' && !Array.isArray(table)
                ? String((table as { display_name?: unknown; name?: unknown }).display_name
                    ?? (table as { name?: unknown }).name
                    ?? '')
                : '',
        tableName:
            table !== null && typeof table === 'object' && !Array.isArray(table)
                ? String((table as { name?: unknown }).name ?? '')
                : '',
        version: typeof detail.version === 'number' ? detail.version : undefined,
        operation: typeof detail.operation === 'string' ? detail.operation : undefined,
        reason: typeof detail.reason === 'string' ? detail.reason : undefined,
        enteredOnBehalf: detail.entered_on_behalf === true,
        ownerLabel:
            owner !== null && typeof owner === 'object' && !Array.isArray(owner)
                ? (owner as { label?: unknown }).label
                : undefined,
        ownerUserId:
            owner !== null && typeof owner === 'object' && !Array.isArray(owner)
                ? (owner as { user_id?: unknown }).user_id
                : undefined,
    };
}

function readJobDetail(detail: Record<string, unknown> | null) {
    if (detail === null) return null;
    const job = detail.job;
    const action = detail.action;
    const jobObj =
        job !== null && typeof job === 'object' && !Array.isArray(job) ? (job as Record<string, unknown>) : null;
    const actionObj =
        action !== null && typeof action === 'object' && !Array.isArray(action)
            ? (action as Record<string, unknown>)
            : null;
    const plannedAt = typeof jobObj?.planned_at === 'string' ? jobObj.planned_at : undefined;
    const dueAt = typeof jobObj?.due_at === 'string' ? jobObj.due_at : undefined;
    const reasonCode = typeof jobObj?.reason === 'string' ? jobObj.reason : undefined;
    const redacted = jobObj?.redacted === true;
    const armHidden = detail.arm_hidden === true;
    const arm = detail.arm;
    const armKeys =
        Array.isArray(arm) ? arm.filter((item): item is string => typeof item === 'string') : [];
    return {
        actionName: typeof actionObj?.name === 'string' ? actionObj.name : undefined,
        actionRef: typeof actionObj?.ref === 'string' ? actionObj.ref : undefined,
        plannedAt,
        dueAt,
        reasonCode,
        redacted,
        armHidden,
        armKeys,
        status: typeof jobObj?.status === 'string' ? jobObj.status : undefined,
    };
}

function readMembershipDetail(detail: Record<string, unknown> | null) {
    if (detail === null) return null;
    const group = detail.group;
    const role = detail.role;
    if (group !== null && typeof group === 'object' && !Array.isArray(group)) {
        return { noun: 'group' as const, name: String((group as { name?: unknown }).name ?? '') };
    }
    if (role !== null && typeof role === 'object' && !Array.isArray(role)) {
        return { noun: 'role' as const, name: String((role as { name?: unknown }).name ?? '') };
    }
    return null;
}

function readTriggerReason(detail: Record<string, unknown> | null): string {
    if (detail === null) return '';
    const reason = detail.reason;
    if (typeof reason === 'string') return describeOutcomeReason(reason);
    return '';
}

interface IUserTimelineEventDetailsProps {
    event: ITimelineEvent;
    subject: ITimelineSubject;
    onOpenActionHistory?: (actionId: number, title: string) => void;
    canOpenActionHistory?: boolean;
}

export function UserTimelineEventDetails({
    event,
    subject,
    onOpenActionHistory,
    canOpenActionHistory = false,
}: IUserTimelineEventDetailsProps) {
    const meta = getTimelineKindMeta(event.kind);
    const localTime = formatTimelineLocalTime(event.at);
    const timeTitle = event.at;

    if (!event.visible) {
        const HiddenIcon = HIDDEN_LINE_ICON;
        return (
            <Group gap="sm" align="flex-start" wrap="nowrap" data-visible="false" data-testid={`timeline-event-${event.id}`}>
                <HiddenIcon size={18} className={classes.hiddenIcon} aria-hidden />
                <Stack gap={2}>
                    <Text size="sm" c="dimmed" className="eventTitle">
                        {event.title}
                    </Text>
                    <Text size="xs" c="dimmed" title={timeTitle}>
                        {localTime}
                    </Text>
                </Stack>
            </Group>
        );
    }

    const detail = event.detail as Record<string, unknown> | null;

    return (
        <Stack gap={4} data-visible="true" data-testid={`timeline-event-${event.id}`}>
            <Group gap="xs" wrap="wrap" align="center">
                <Badge size="sm" variant="light" color={meta.color}>
                    {meta.label}
                </Badge>
                <Text size="sm" fw={500} className="eventTitle">
                    {event.title}
                </Text>
            </Group>
            <Text size="xs" c="dimmed" title={timeTitle}>
                {localTime}
            </Text>
            {isRecordKind(event.kind) && (() => {
                const record = readRecordDetail(detail);
                if (record === null) return null;
                return (
                    <Stack gap={2}>
                        {record.tableLabel !== '' && (
                            <Text size="sm">
                                Table: {record.tableLabel}
                            </Text>
                        )}
                        {record.version !== undefined && (
                            <Text size="sm">Version {record.version}</Text>
                        )}
                        {record.operation !== undefined && (
                            <Text size="sm">Operation: {record.operation}</Text>
                        )}
                        {event.actor.label !== null && event.actor.label !== '' && (
                            <Text size="sm">
                                {event.actor.kind === 'on_behalf' || record.enteredOnBehalf
                                    ? `Entered on behalf by ${event.actor.label}`
                                    : `Entered by ${event.actor.label}`}
                            </Text>
                        )}
                        {record.ownerUserId !== subject.user_id && typeof record.ownerLabel === 'string' && record.ownerLabel !== '' && (
                            <Text size="sm">for {record.ownerLabel}</Text>
                        )}
                        {record.reason !== undefined && record.reason !== '' && (
                            <Text size="sm">Reason: {record.reason}</Text>
                        )}
                    </Stack>
                );
            })()}
            {isJobKind(event.kind) && (() => {
                const job = readJobDetail(detail);
                if (job === null) return null;
                return (
                    <Stack gap={2}>
                        {job.actionName !== undefined && (
                            <Text size="sm">Action: {job.actionName}</Text>
                        )}
                        {job.actionRef !== undefined && (
                            <Text size="sm">{describeRevisionRef(job.actionRef)}</Text>
                        )}
                        {job.armHidden ? (
                            <Text size="sm">{ARMS_HIDDEN_TEXT}</Text>
                        ) : (
                            job.armKeys.length > 0 && <Text size="sm">Arm: {job.armKeys.join(', ')}</Text>
                        )}
                        {job.plannedAt !== undefined && (
                            <Text size="sm">Planned: {new Date(job.plannedAt).toLocaleString()}</Text>
                        )}
                        {job.dueAt !== undefined && (
                            <Text size="sm">Due: {new Date(job.dueAt).toLocaleString()}</Text>
                        )}
                        {job.redacted && <Text size="sm">Content removed</Text>}
                        {job.status !== undefined && job.reasonCode !== undefined && (
                            <Text size="sm">Status: {job.status} — {describeOutcomeReason(job.reasonCode)}</Text>
                        )}
                        {event.kind === 'job_skipped' && job.reasonCode !== undefined && (
                            <Text size="sm">Skipped: {describeOutcomeReason(job.reasonCode)}</Text>
                        )}
                        {canOpenActionHistory && event.refs.action_id !== undefined && onOpenActionHistory !== undefined && (
                            <Anchor
                                component="button"
                                type="button"
                                size="sm"
                                onClick={(evt) => {
                                    evt.stopPropagation();
                                    onOpenActionHistory(event.refs.action_id as number, job.actionName ?? `Action ${event.refs.action_id}`);
                                }}
                            >
                                Action history
                            </Anchor>
                        )}
                    </Stack>
                );
            })()}
            {isTriggerKind(event.kind) && (
                <Stack gap={2}>
                    {detail !== null && typeof detail.action === 'object' && detail.action !== null && !Array.isArray(detail.action) && (
                        <Text size="sm">Action: {String((detail.action as { name?: unknown }).name ?? '')}</Text>
                    )}
                    <Text size="sm">Skipped: {readTriggerReason(detail)}</Text>
                </Stack>
            )}
            {isMembershipKind(event.kind) && (() => {
                const membership = readMembershipDetail(detail);
                if (membership === null) return null;
                return (
                    <Stack gap={2}>
                        <Text size="sm">
                            {membership.noun === 'group' ? 'Group' : 'Role'}: {membership.name}
                        </Text>
                        {event.actor.label !== null && event.actor.label !== '' && (
                            <Text size="sm">By {event.actor.label}</Text>
                        )}
                    </Stack>
                );
            })()}
        </Stack>
    );
}