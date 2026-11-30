/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Group } from '@mantine/core';
import type { ITimelineEvent } from '../../../../../shared';
import { getTimelineKindMeta, HIDDEN_LINE_ICON } from './timeline-kind-config';
import type { ITimelineEventLinks } from './timeline-utils';
import { UserTimelineEventDetails } from './UserTimelineEventDetails';
import classes from './UserTimeline.module.css';

interface IUserTimelineEventCardProps extends ITimelineEventLinks {
    event: ITimelineEvent;
}

export function UserTimelineEventCard({
    event,
    subject,
    onRecordClick,
    onJobClick,
    onMembershipClick,
    onOpenActionHistory,
    canOpenRecord = false,
    canOpenJob = false,
    canOpenMembership = false,
    canOpenActionHistory = false,
}: IUserTimelineEventCardProps) {
    const meta = getTimelineKindMeta(event.kind);
    const KindIcon = event.visible ? meta.icon : HIDDEN_LINE_ICON;

    if (!event.visible) {
        return (
            <div
                className={`${classes.eventCard} ${classes.eventCardMuted}`}
                data-testid={`timeline-card-${event.id}`}
                aria-label="A line you may not read"
            >
                <UserTimelineEventDetails event={event} subject={subject} />
            </div>
        );
    }

    const isClickable =
        (event.kind.startsWith('record_') && canOpenRecord && event.refs.record_ref) ||
        (event.kind.startsWith('job_') && canOpenJob && event.refs.job_id) ||
        ((event.kind === 'group_joined' || event.kind === 'group_left' || event.kind === 'role_added' || event.kind === 'role_removed')
            && canOpenMembership);

    const handleClick = () => {
        if (event.kind.startsWith('record_') && canOpenRecord && onRecordClick !== undefined) {
            const detail = event.detail as Record<string, unknown> | null;
            const table = detail?.table;
            const tableName =
                table !== null && typeof table === 'object' && !Array.isArray(table)
                    ? String((table as { name?: unknown }).name ?? '')
                    : '';
            const recordId =
                detail !== null && typeof detail.record_id === 'number'
                    ? detail.record_id
                    : undefined;
            if (tableName !== '' && recordId !== undefined) {
                onRecordClick(tableName, recordId);
            }
            return;
        }
        if (event.kind.startsWith('job_') && canOpenJob && onJobClick !== undefined && event.refs.job_id !== undefined) {
            onJobClick(event.refs.job_id);
            return;
        }
        if (
            (event.kind === 'group_joined' || event.kind === 'group_left' || event.kind === 'role_added' || event.kind === 'role_removed')
            && canOpenMembership
            && onMembershipClick !== undefined
        ) {
            onMembershipClick();
        }
    };

    const body = (
        <Group gap="sm" align="flex-start" wrap="nowrap">
            <KindIcon size={20} color={`var(--mantine-color-${meta.color}-filled)`} aria-hidden />
            <div style={{ flex: 1, minWidth: 0 }}>
                <UserTimelineEventDetails
                    event={event}
                    subject={subject}
                    onOpenActionHistory={onOpenActionHistory}
                    canOpenActionHistory={canOpenActionHistory}
                />
            </div>
        </Group>
    );

    if (!isClickable) {
        return (
            <div className={classes.eventCard} data-testid={`timeline-card-${event.id}`}>
                {body}
            </div>
        );
    }

    // The card holds other buttons ("Action history"), so it is not a button itself: one transparent button
    // covers it (reachable by keyboard; Enter and Space click it and the click reaches the card).
    return (
        <div
            className={`${classes.eventCard} ${classes.eventCardInteractive}`}
            data-testid={`timeline-card-${event.id}`}
            onClick={handleClick}
        >
            <button type="button" className={classes.eventCardOpen} aria-label={`Open: ${event.title}`} />
            {body}
        </div>
    );
}