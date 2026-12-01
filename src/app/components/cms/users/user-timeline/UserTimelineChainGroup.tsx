/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import { Button, Stack } from '@mantine/core';
import { countChainNodes, type ITimelineChainNode, type ITimelineEventLinks } from './timeline-utils';
import { UserTimelineEventCard } from './UserTimelineEventCard';
import classes from './UserTimeline.module.css';

interface IUserTimelineChainGroupProps extends ITimelineEventLinks {
    node: ITimelineChainNode;
}

function ChainToggle({
    childCount,
    expanded,
    onToggle,
}: {
    childCount: number;
    expanded: boolean;
    onToggle: () => void;
}) {
    if (childCount === 0) return null;
    const label = expanded ? 'Hide' : `Show ${childCount} linked event${childCount === 1 ? '' : 's'}`;
    return (
        <Button
            variant="subtle"
            size="compact-xs"
            onClick={onToggle}
            aria-expanded={expanded}
            type="button"
        >
            {label}
        </Button>
    );
}

export function UserTimelineChainGroup({
    node,
    subject,
    onRecordClick,
    onJobClick,
    onMembershipClick,
    onOpenActionHistory,
    canOpenRecord,
    canOpenJob,
    canOpenMembership,
    canOpenActionHistory,
}: IUserTimelineChainGroupProps) {
    const childCount = useMemo(() => {
        const total = countChainNodes(node) - 1;
        return total;
    }, [node]);

    const [expanded, setExpanded] = useState(childCount <= 3);

    const renderChildren = (children: ITimelineChainNode[]) => (
        <div className={classes.chainChildren}>
            {children.map((child) => (
                <UserTimelineChainGroup
                    key={child.event.id}
                    node={child}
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
            ))}
        </div>
    );

    return (
        <Stack gap={4} className={classes.chain}>
            <UserTimelineEventCard
                event={node.event}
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
            {childCount > 0 && (
                <ChainToggle
                    childCount={childCount}
                    expanded={expanded}
                    onToggle={() => {
                        setExpanded((v) => !v);
                    }}
                />
            )}
            {expanded && node.children.length > 0 && renderChildren(node.children)}
        </Stack>
    );
}