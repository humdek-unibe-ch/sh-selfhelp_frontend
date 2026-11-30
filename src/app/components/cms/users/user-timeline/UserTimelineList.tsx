/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Stack, Text, Title, Timeline } from '@mantine/core';
import type { ITimelineEvent } from '../../../../../shared';
import { buildTimelineForest, groupEventsByDay, type ITimelineEventLinks } from './timeline-utils';
import { getTimelineKindMeta, HIDDEN_LINE_ICON } from './timeline-kind-config';
import { UserTimelineChainGroup } from './UserTimelineChainGroup';
import classes from './UserTimeline.module.css';

interface IUserTimelineListProps extends ITimelineEventLinks {
    events: ITimelineEvent[];
}

export function UserTimelineList({
    events,
    subject,
    onRecordClick,
    onJobClick,
    onMembershipClick,
    onOpenActionHistory,
    canOpenRecord,
    canOpenJob,
    canOpenMembership,
    canOpenActionHistory,
}: IUserTimelineListProps) {
    const dayGroups = groupEventsByDay(events);

    return (
        <Stack gap="lg">
            {dayGroups.map((day) => {
                const forest = buildTimelineForest(day.events);
                return (
                    <Stack key={day.dayKey} gap="sm">
                        <Title order={3} size="h4" className={classes.dayHeading}>
                            {day.heading}
                        </Title>
                        <Timeline bulletSize={22} lineWidth={2} active={-1}>
                            {forest.map((node) => {
                                const meta = getTimelineKindMeta(node.event.kind);
                                const Icon = node.event.visible ? meta.icon : HIDDEN_LINE_ICON;
                                return (
                                    <Timeline.Item
                                        key={node.event.id}
                                        bullet={<Icon size={14} aria-hidden />}
                                        color={node.event.visible ? meta.color : 'gray'}
                                        title={null}
                                    >
                                        <UserTimelineChainGroup
                                            node={node}
                                            subject={subject}
                                            onRecordClick={onRecordClick}
                                            onJobClick={onJobClick}
                                            onMembershipClick={onMembershipClick}
                                            onOpenActionHistory={onOpenActionHistory}
                                            canOpenRecord={canOpenRecord}
                                            canOpenJob={canOpenJob}
                                            canOpenMembership={canOpenMembership}
                                            canOpenActionHistory={canOpenActionHistory}
                                        />
                                    </Timeline.Item>
                                );
                            })}
                        </Timeline>
                    </Stack>
                );
            })}
            {dayGroups.length === 0 && (
                <Text size="sm" c="dimmed">
                    No events match the current filters.
                </Text>
            )}
        </Stack>
    );
}