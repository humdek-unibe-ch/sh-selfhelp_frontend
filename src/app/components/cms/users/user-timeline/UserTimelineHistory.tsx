/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Fragment, useState } from 'react';
import { ActionIcon, Button, Table, Text, ThemeIcon, VisuallyHidden } from '@mantine/core';
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import type { ITimelineEvent, ITimelineSubject } from '../../../../../shared';
import { adminTableClasses } from '../../shared/admin-table';
import { getTimelineKindMeta, HIDDEN_LINE_ICON } from './timeline-kind-config';
import { describeTimelineEvent } from './timeline-event-text';
import {
    countChainNodes,
    formatTimelineDateTime,
    formatTimelineLocalTime,
    groupChainsByDay,
    localDayKey,
    type ITimelineChainNode,
} from './timeline-utils';
import { UserTimelineRowDetails, type ITimelineDetailLinks } from './UserTimelineRowDetails';
import classes from './UserTimeline.module.css';

const FOLD_FROM = 3;

interface IHistoryRow {
    event: ITimelineEvent;
    depth: number;
    /** Set on the first line of a long chain: how many lines follow it. */
    followCount: number;
}

function flatten(node: ITimelineChainNode, depth: number, unfolded: Set<string>, rows: IHistoryRow[]): void {
    const followCount = depth === 0 ? countChainNodes(node) - 1 : 0;
    rows.push({ event: node.event, depth, followCount: followCount > FOLD_FROM ? followCount : 0 });
    if (followCount > FOLD_FROM && !unfolded.has(node.event.id)) return;
    for (const child of node.children) flatten(child, depth + 1, unfolded, rows);
}

interface IUserTimelineHistoryProps {
    events: ITimelineEvent[];
    subject: ITimelineSubject;
    links: ITimelineDetailLinks;
}

/** What happened to the participant, as the shared admin table: one line per event, effects under their cause. */
export function UserTimelineHistory({ events, subject, links }: IUserTimelineHistoryProps) {
    const [open, setOpen] = useState<Set<string>>(new Set());
    const [unfolded, setUnfolded] = useState<Set<string>>(new Set());

    const toggle = (set: Set<string>, id: string): Set<string> => {
        const next = new Set(set);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
    };

    return (
        <div className={adminTableClasses.tableWrapper}>
            <div className={adminTableClasses.tableScrollContainer}>
                <Table verticalSpacing="xs" horizontalSpacing="md" aria-label="History">
                    <Table.Thead>
                        <Table.Tr>
                            <Table.Th className={`${adminTableClasses.tableHeader} ${classes.timeCol}`}>Time</Table.Th>
                            <Table.Th className={adminTableClasses.tableHeader}>What happened</Table.Th>
                            <Table.Th className={`${adminTableClasses.tableHeader} ${classes.actionCol}`}>
                                <VisuallyHidden>Details</VisuallyHidden>
                            </Table.Th>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {groupChainsByDay(events).map((day) => {
                            const rows: IHistoryRow[] = [];
                            for (const chain of day.chains) flatten(chain, 0, unfolded, rows);
                            return (
                                <Fragment key={day.dayKey}>
                                    <Table.Tr className={classes.dayRow}>
                                        <Table.Th colSpan={3} scope="colgroup">
                                            {day.heading}
                                        </Table.Th>
                                    </Table.Tr>
                                    {rows.map(({ event, depth, followCount }) => {
                                        const meta = getTimelineKindMeta(event.kind);
                                        const Icon = event.visible ? meta.icon : HIDDEN_LINE_ICON;
                                        const text = describeTimelineEvent(event, formatTimelineDateTime);
                                        const isOpen = open.has(event.id);
                                        const detailsId = `timeline-details-${event.id}`;
                                        return (
                                            <Fragment key={event.id}>
                                                <Table.Tr className={event.visible ? undefined : classes.mutedRow} data-testid={`timeline-row-${event.id}`}>
                                                    <Table.Td className={`${adminTableClasses.tableCell} ${classes.timeCell}`} title={event.at}>
                                                        {localDayKey(event.at) === day.dayKey
                                                            ? formatTimelineLocalTime(event.at)
                                                            : formatTimelineDateTime(event.at)}
                                                    </Table.Td>
                                                    <Table.Td className={adminTableClasses.tableCell}>
                                                        <div className={`${classes.what} ${depth > 0 ? classes.child : ''}`}>
                                                            <ThemeIcon size="sm" radius="xl" variant="light" color={event.visible ? meta.color : 'gray'} aria-hidden>
                                                                <Icon size={14} />
                                                            </ThemeIcon>
                                                            <div className={classes.whatText}>
                                                                <Text size="sm" fw={event.visible ? 500 : 400} c={event.visible ? undefined : 'dimmed'}>
                                                                    {text.headline}
                                                                </Text>
                                                                {text.secondary.length > 0 && (
                                                                    <Text size="xs" c="dimmed">
                                                                        {text.secondary.join(' · ')}
                                                                    </Text>
                                                                )}
                                                                {followCount > 0 && (
                                                                    <Button
                                                                        variant="subtle"
                                                                        size="compact-xs"
                                                                        mt={2}
                                                                        aria-expanded={unfolded.has(event.id)}
                                                                        onClick={() => {
                                                                            setUnfolded((current) => toggle(current, event.id));
                                                                        }}
                                                                    >
                                                                        {unfolded.has(event.id) ? 'Hide what followed' : `Show ${followCount} events that followed`}
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </Table.Td>
                                                    <Table.Td className={`${adminTableClasses.tableCell} ${adminTableClasses.actionsCell}`}>
                                                        {event.visible && (
                                                            <ActionIcon
                                                                variant="subtle"
                                                                color="gray"
                                                                size="sm"
                                                                aria-expanded={isOpen}
                                                                aria-controls={isOpen ? detailsId : undefined}
                                                                aria-label={`${isOpen ? 'Hide' : 'Show'} details: ${text.headline}`}
                                                                onClick={() => {
                                                                    setOpen((current) => toggle(current, event.id));
                                                                }}
                                                            >
                                                                {isOpen ? <IconChevronDown size={16} /> : <IconChevronRight size={16} />}
                                                            </ActionIcon>
                                                        )}
                                                    </Table.Td>
                                                </Table.Tr>
                                                {isOpen && event.visible && (
                                                    <Table.Tr className={classes.detailsRow}>
                                                        <Table.Td />
                                                        <Table.Td colSpan={2} id={detailsId}>
                                                            {/* Starts under the headline it opened from: past the icon, and past the indent of a caused line. */}
                                                            <div className={`${classes.detailsAlign} ${depth > 0 ? classes.child : ''}`}>
                                                                <UserTimelineRowDetails event={event} subject={subject} {...links} />
                                                            </div>
                                                        </Table.Td>
                                                    </Table.Tr>
                                                )}
                                            </Fragment>
                                        );
                                    })}
                                </Fragment>
                            );
                        })}
                    </Table.Tbody>
                </Table>
            </div>
        </div>
    );
}
