/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Badge, Button, Group, Skeleton, Stack } from '@mantine/core';
import { useIntersection } from '@mantine/hooks';
import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';
import { useUserTimeline, type TUserTimelineFilters } from '../../../../../hooks/useUserTimeline';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import { describeApiError, getApiErrorStatus } from '../../../../../utils/api-error-texts';
import { PageHeader } from '../../../shared/common/PageHeader';
import { EmptyState } from '../../../shared/common/EmptyState';
import { AdminDataHistoryModal } from '../../data/modals/AdminDataHistoryModal';
import { ScheduledJobDetailsModal } from '../../scheduled-jobs/scheduled-job-details-modal/ScheduledJobDetailsModal';
import { RevisionHistoryModal } from '../../../shared/history';
import type { ITimelineEvent } from '../../../../../shared';
import { TestClockPanel } from './TestClockPanel';
import { UserTimelineFilters } from './UserTimelineFilters';
import { UserTimelineList } from './UserTimelineList';
import { distinctActionsFromEvents, mergeActionOptions, type ITimelineActionOption } from './timeline-utils';

interface IUserTimelinePageProps {
    userId: number;
}

export function UserTimelinePage({ userId }: IUserTimelinePageProps) {
    const { permissionChecker } = useAuthUser();
    // Every filter, the action too, is sent to the server: the pages and `next_cursor` follow the filtered list.
    const [serverFilters, setServerFilters] = useState<TUserTimelineFilters>({});
    const [dataHistory, setDataHistory] = useState<{ tableName: string; recordId: number } | null>(null);
    const [jobId, setJobId] = useState<number | null>(null);
    const [actionHistory, setActionHistory] = useState<{ actionId: number; title: string } | null>(null);
    const [membershipHistoryOpen, setMembershipHistoryOpen] = useState(false);

    const timelineQuery = useUserTimeline(userId, serverFilters);
    const lastCursorRequested = useRef<string | null>(null);

    const canUpdateUser = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_USER_UPDATE) ?? false;
    const canOpenRecord = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_DATA_READ) ?? false;
    const canOpenJob = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_SCHEDULED_JOB_READ) ?? false;
    const canOpenActionHistory = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_ACTION_READ) ?? false;
    const canOpenMembership = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_USER_READ) ?? false;

    const subject = timelineQuery.data?.pages[0]?.subject;
    const isTestSubject = subject?.is_test === true;

    const loadedEvents = useMemo(() => {
        const pages = timelineQuery.data?.pages ?? [];
        const merged: ITimelineEvent[] = [];
        const seen = new Set<string>();
        for (const page of pages) {
            for (const event of page.events) {
                if (!seen.has(event.id)) {
                    seen.add(event.id);
                    merged.push(event);
                }
            }
        }
        return merged;
    }, [timelineQuery.data?.pages]);

    // The choices of the action filter: every action seen on this participant's pages so far. With the filter on, the
    // server sends only that action's events, so the loaded events alone would leave one choice.
    const [seenActions, setSeenActions] = useState<{
        userId: number;
        pages: unknown;
        options: ITimelineActionOption[];
    }>({ userId, pages: undefined, options: [] });
    let actionOptions = seenActions.userId === userId ? seenActions.options : [];
    if (seenActions.userId !== userId || seenActions.pages !== timelineQuery.data?.pages) {
        actionOptions = mergeActionOptions(actionOptions, distinctActionsFromEvents(loadedEvents));
        setSeenActions({ userId, pages: timelineQuery.data?.pages, options: actionOptions });
    }

    const { ref: sentinelRef, entry } = useIntersection({ root: null, threshold: 0.1 });

    const {
        data: timelineData,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = timelineQuery;

    const fetchNextIfNeeded = () => {
        if (!hasNextPage || isFetchingNextPage) return;
        const cursor = timelineData?.pages.at(-1)?.next_cursor ?? null;
        if (cursor !== null && lastCursorRequested.current === cursor) return;
        if (cursor !== null) lastCursorRequested.current = cursor;
        void fetchNextPage();
    };

    useEffect(() => {
        if (entry?.isIntersecting) {
            fetchNextIfNeeded();
        }
        // Intersection fires only when visibility changes; pagination props are read on each fire.
        // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    }, [entry?.isIntersecting, hasNextPage, isFetchingNextPage, timelineData?.pages, fetchNextPage]);

    useEffect(() => {
        lastCursorRequested.current = null;
    }, [serverFilters, userId]);

    const firstError = timelineQuery.error;
    const notFound = timelineQuery.isError && getApiErrorStatus(firstError) === 404;

    if (notFound) {
        return <EmptyState title="Participant not found" description="This participant may not exist or you may not see them." />;
    }

    const title = subject !== undefined ? `Timeline · ${subject.label}` : `Timeline · User ${userId}`;

    return (
        <Stack gap="md">
            <Group gap="sm">
                <Button
                    component={Link}
                    href="/admin/users"
                    variant="subtle"
                    leftSection={<IconArrowLeft size={16} />}
                    aria-label="Back to Users"
                >
                    Users
                </Button>
            </Group>
            <PageHeader title={title}>
                {isTestSubject && (
                    <Badge color="orange" variant="light">
                        Test
                    </Badge>
                )}
            </PageHeader>

            {isTestSubject && canUpdateUser && subject !== undefined && (
                <TestClockPanel userId={userId} offsetSeconds={subject.test_clock_offset_seconds} />
            )}

            <UserTimelineFilters
                serverFilters={serverFilters}
                onServerFiltersChange={setServerFilters}
                actionOptions={actionOptions}
                isFetching={timelineQuery.isFetching}
                onRefresh={() => {
                    void timelineQuery.refetch();
                }}
            />

            {timelineQuery.isLoading && (
                <Stack gap="sm">
                    <Skeleton height={48} />
                    <Skeleton height={120} />
                    <Skeleton height={120} />
                </Stack>
            )}

            {timelineQuery.isError && !notFound && (
                <Alert color="red" title="Could not load the timeline">
                    {describeApiError(firstError, 'The participant timeline could not be loaded.')}
                </Alert>
            )}

            {subject !== undefined && !timelineQuery.isLoading && (
                <UserTimelineList
                    events={loadedEvents}
                    subject={subject}
                    canOpenRecord={canOpenRecord}
                    canOpenJob={canOpenJob}
                    canOpenMembership={canOpenMembership}
                    canOpenActionHistory={canOpenActionHistory}
                    onRecordClick={(tableName, recordId) => {
                        setDataHistory({ tableName, recordId });
                    }}
                    onJobClick={(id) => {
                        setJobId(id);
                    }}
                    onMembershipClick={() => {
                        setMembershipHistoryOpen(true);
                    }}
                    onOpenActionHistory={(actionId, historyTitle) => {
                        setActionHistory({ actionId, title: historyTitle });
                    }}
                />
            )}

            <Stack gap="xs" align="center">
                {timelineQuery.hasNextPage && (
                    <Button
                        variant="light"
                        onClick={fetchNextIfNeeded}
                        loading={timelineQuery.isFetchingNextPage}
                        disabled={timelineQuery.isFetchingNextPage}
                        aria-label="Load more timeline events"
                    >
                        {timelineQuery.isFetchingNextPage ? 'Loading more' : 'Load more'}
                    </Button>
                )}
                {!timelineQuery.hasNextPage && loadedEvents.length > 0 && (
                    <span data-testid="timeline-end">End of timeline</span>
                )}
                <div ref={sentinelRef} aria-hidden style={{ height: 1, width: '100%' }} />
            </Stack>

            <AdminDataHistoryModal
                opened={dataHistory !== null}
                onClose={() => {
                    setDataHistory(null);
                }}
                tableName={dataHistory?.tableName ?? ''}
                recordId={dataHistory?.recordId ?? 0}
            />
            <ScheduledJobDetailsModal
                opened={jobId !== null}
                onClose={() => {
                    setJobId(null);
                }}
                jobId={jobId ?? undefined}
            />
            <RevisionHistoryModal
                opened={actionHistory !== null}
                onClose={() => {
                    setActionHistory(null);
                }}
                kind="action"
                itemId={actionHistory?.actionId ?? null}
                title={actionHistory !== null ? `History · ${actionHistory.title}` : 'History'}
            />
            <RevisionHistoryModal
                opened={membershipHistoryOpen}
                onClose={() => {
                    setMembershipHistoryOpen(false);
                }}
                kind="membership"
                itemId={userId}
                title={subject !== undefined ? `History · memberships · ${subject.label}` : 'Membership history'}
            />
        </Stack>
    );
}