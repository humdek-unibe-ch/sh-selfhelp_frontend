/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Alert, Divider, Group, Paper, Skeleton, Stack, Text } from '@mantine/core';
import { IconAlertTriangle, IconCalendarEvent, IconClockExclamation, IconX } from '@tabler/icons-react';
import type { ITimelineOutlook, IOutlookItem } from './timeline-outlook';
import { formatRelativeTime, formatTimelineDateTime } from './timeline-utils';
import classes from './UserTimeline.module.css';

interface IUserTimelineOutlookProps {
    /** Which answer this tab shows. */
    show: 'upcoming' | 'notDone';
    outlook: ITimelineOutlook | undefined;
    isLoading: boolean;
    errorText: string | null;
    truncated: boolean;
    nowMs: number;
}

interface IOutlookAreaProps {
    title: string;
    count: number | null;
    emptyText: string;
    children: ReactNode;
}

function OutlookArea({ title, count, emptyText, children }: IOutlookAreaProps) {
    // The tab above names the list and counts it, so the box shows only the items.
    return (
        <Paper withBorder radius="md" px="md" py="xs" component="section" aria-label={title}>
            {count === 0 ? (
                <Text size="sm" c="dimmed" py="xs">
                    {emptyText}
                </Text>
            ) : (
                <Stack gap={0}>{children}</Stack>
            )}
        </Paper>
    );
}

function UpcomingRow({ item, nowMs }: { item: IOutlookItem; nowMs: number }) {
    const Icon = item.overdue ? IconClockExclamation : IconCalendarEvent;
    return (
        <Group gap="sm" wrap="nowrap" align="flex-start" py="xs" className={classes.outlookRow}>
            <Icon
                size={18}
                aria-hidden
                color={item.overdue ? 'var(--mantine-color-yellow-filled)' : 'var(--mantine-color-blue-filled)'}
                className={classes.outlookIcon}
            />
            <div className={classes.outlookText}>
                <Text size="sm" fw={500}>
                    {item.headline}
                </Text>
                {item.facts.length > 0 && (
                    <Text size="xs" c="dimmed">
                        {item.facts.join(' · ')}
                    </Text>
                )}
                <Text size="xs" mt={2}>
                    {item.overdue ? 'Due, not run yet' : 'Waiting'}
                </Text>
            </div>
            <div className={classes.outlookWhen}>
                <Text size="sm" fw={500}>
                    {formatTimelineDateTime(item.at)}
                </Text>
                <Text size="xs" c="dimmed">
                    {formatRelativeTime(item.at, nowMs)}
                </Text>
            </div>
        </Group>
    );
}

function NotDoneRow({ item, nowMs }: { item: IOutlookItem; nowMs: number }) {
    const isFailure = item.event.kind === 'job_failed';
    const Icon = isFailure ? IconAlertTriangle : IconX;
    return (
        <Group gap="sm" wrap="nowrap" align="flex-start" py="xs" className={classes.outlookRow}>
            <Icon
                size={18}
                aria-hidden
                color={isFailure ? 'var(--mantine-color-red-filled)' : 'var(--mantine-color-yellow-filled)'}
                className={classes.outlookIcon}
            />
            <div className={classes.outlookText}>
                <Text size="sm" fw={500}>
                    {item.headline}
                </Text>
                {item.facts.length > 0 && (
                    <Text size="xs" c="dimmed">
                        {item.facts.join(' · ')}
                    </Text>
                )}
                {item.reason !== undefined && item.reason !== '' && (
                    <Text size="sm" mt={2}>
                        Why: {item.reason}
                    </Text>
                )}
            </div>
            <div className={classes.outlookWhen}>
                <Text size="sm" fw={500}>
                    {formatTimelineDateTime(item.at)}
                </Text>
                <Text size="xs" c="dimmed">
                    {formatRelativeTime(item.at, nowMs)}
                </Text>
            </div>
        </Group>
    );
}

function withDividers<T extends { id: string }>(items: T[], render: (item: T) => ReactNode): ReactNode[] {
    return items.flatMap((item, index) => [
        index > 0 ? <Divider key={`divider-${item.id}`} /> : null,
        <div key={item.id}>{render(item)}</div>,
    ]);
}

/** One of the two answers a researcher looks for: what comes next, or what did not happen and why. */
export function UserTimelineOutlook({ show, outlook, isLoading, errorText, truncated, nowMs }: IUserTimelineOutlookProps) {
    if (isLoading) {
        return <Skeleton height={112} radius="md" aria-busy="true" aria-label="Loading" />;
    }

    if (errorText !== null) {
        return (
            <Alert color="red" title={show === 'upcoming' ? 'Could not load what comes next' : 'Could not load what did not happen'}>
                {errorText}
            </Alert>
        );
    }

    if (outlook === undefined) return null;

    return (
        <Stack gap="xs">
            {show === 'upcoming' ? (
                <OutlookArea title="Coming up" count={outlook.upcoming.length} emptyText="Nothing is waiting to run.">
                    {withDividers(outlook.upcoming, (item) => (
                        <UpcomingRow item={item} nowMs={nowMs} />
                    ))}
                </OutlookArea>
            ) : (
                <OutlookArea
                    title="Did not happen"
                    count={outlook.notDone.length}
                    emptyText="Nothing failed, was skipped or was cancelled."
                >
                    {withDividers(outlook.notDone, (item) => (
                        <NotDoneRow item={item} nowMs={nowMs} />
                    ))}
                </OutlookArea>
            )}
            {(truncated || outlook.hiddenCount > 0) && (
                <Text size="xs" c="dimmed">
                    {truncated && 'Only the newest job lines were read, so older ones may be missing.'}
                    {outlook.hiddenCount > 0 &&
                        ` ${outlook.hiddenCount} ${outlook.hiddenCount === 1 ? 'line is' : 'lines are'} hidden from you.`}
                </Text>
            )}
        </Stack>
    );
}
