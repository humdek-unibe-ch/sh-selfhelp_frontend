/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Badge, Button, Group, Paper, Skeleton, Stack, Tabs, Text } from '@mantine/core';
import { useIntersection } from '@mantine/hooks';
import { IconCalendarEvent, IconCircleX, IconHistory } from '@tabler/icons-react';
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState, useQueryStates } from 'nuqs';
import { useTimelineOutlook, useUserTimeline, type TUserTimelineFilters } from '../../../../../hooks/useUserTimeline';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import { describeApiError, getApiErrorStatus } from '../../../../../utils/api-error-texts';
import { PageHeader } from '../../../shared/common/PageHeader';
import { FilterToggleButton } from '../../../shared/common/FilterControls';
import { EmptyState } from '../../../shared/common/EmptyState';
import { AdminDataHistoryModal } from '../../data/modals/AdminDataHistoryModal';
import { ScheduledJobDetailsModal } from '../../scheduled-jobs/scheduled-job-details-modal/ScheduledJobDetailsModal';
import { RevisionHistoryModal } from '../../../shared/history';
import type { ITimelineEvent } from '../../../../../shared';
import { TestClockPanel } from './TestClockPanel';
import { UserTimelineFilters, type ITimelineFilterState } from './UserTimelineFilters';
import { UserTimelineHistory } from './UserTimelineHistory';
import { UserTimelineOutlook } from './UserTimelineOutlook';
import { buildOutlook } from './timeline-outlook';
import { TIMELINE_VIEWS } from './timeline-kind-config';
import { distinctActionsFromEvents, formatDateParam, mergeActionOptions, type ITimelineActionOption } from './timeline-utils';

interface IUserTimelinePageProps {
    userId: number;
}

const TIMELINE_TABS = ['history', 'upcoming', 'not-done'] as const;

const FILTER_PARSERS = {
    view: parseAsStringLiteral(TIMELINE_VIEWS.map((view) => view.value)).withDefault('all'),
    action: parseAsInteger,
    from: parseAsString,
    to: parseAsString,
};

export function UserTimelinePage({ userId }: IUserTimelinePageProps) {
    const { permissionChecker } = useAuthUser();
    // The filters live in the URL, so a filtered timeline can be linked; every filter is sent to the server.
    const [urlFilters, setUrlFilters] = useQueryStates(FILTER_PARSERS);
    const [tab, setTab] = useQueryState('tab', parseAsStringLiteral(TIMELINE_TABS).withDefault('history'));
    const filters: ITimelineFilterState = {
        view: urlFilters.view,
        actionId: urlFilters.action,
        from: urlFilters.from,
        to: urlFilters.to,
    };
    const serverFilters = useMemo<TUserTimelineFilters>(() => {
        const result: TUserTimelineFilters = {};
        const kinds = TIMELINE_VIEWS.find((view) => view.value === urlFilters.view)?.kinds;
        if (kinds !== undefined) result.kinds = kinds;
        if (urlFilters.action !== null) result.action_id = urlFilters.action;
        const from = formatDateParam(urlFilters.from);
        const to = formatDateParam(urlFilters.to);
        if (from !== undefined) result.from = from;
        if (to !== undefined) result.to = to;
        return result;
    }, [urlFilters.view, urlFilters.action, urlFilters.from, urlFilters.to]);
    const isFiltered = Object.keys(serverFilters).length > 0;

    const [dataHistory, setDataHistory] = useState<{ tableName: string; recordId: number } | null>(null);
    const [jobId, setJobId] = useState<number | null>(null);
    const [actionHistory, setActionHistory] = useState<{ actionId: number; title: string } | null>(null);
    const [membershipHistoryOpen, setMembershipHistoryOpen] = useState(false);
    const [now] = useState(() => Date.now());

    const timelineQuery = useUserTimeline(userId, serverFilters);
    const outlookQuery = useTimelineOutlook(userId);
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

    const resetFilters = () => {
        void setUrlFilters(null);
    };

    const outlookData = outlookQuery.data;
    // "Now" is the time the outlook was read, on the participant's own clock (a test clock may run ahead).
    const outlookNow = outlookQuery.dataUpdatedAt > 0 ? outlookQuery.dataUpdatedAt : now;
    const outlook = useMemo(
        () => (outlookData !== undefined ? buildOutlook(outlookData.events, outlookData.subject, outlookNow) : undefined),
        [outlookData, outlookNow],
    );

    const firstError = timelineQuery.error;
    const notFound = timelineQuery.isError && getApiErrorStatus(firstError) === 404;

    if (notFound) {
        return <EmptyState title="Participant not found" description="This participant may not exist or you may not see them." />;
    }

    const title = subject !== undefined ? `Timeline · ${subject.label}` : 'Timeline';

    const detailLinks = {
        canOpenRecord,
        canOpenJob,
        canOpenMembership,
        canOpenActionHistory,
        onOpenRecord: (tableName: string, recordId: number) => {
            setDataHistory({ tableName, recordId });
        },
        onOpenJob: (id: number) => {
            setJobId(id);
        },
        onOpenMembership: () => {
            setMembershipHistoryOpen(true);
        },
        onOpenActionHistory: (actionId: number, historyTitle: string) => {
            setActionHistory({ actionId, title: historyTitle });
        },
    };

    return (
        <Stack gap="md">
            <PageHeader title={title} back={{ label: 'All users', href: '/admin/users' }}>
                {/* Only the History tab has filters. */}
                {tab === 'history' && (
                    <FilterToggleButton screenId="user-timeline" appliedCount={Object.keys(serverFilters).length} />
                )}
                {isTestSubject && (
                    <Group gap="sm" wrap="wrap">
                        <Badge color="orange" variant="light">
                            Test participant
                        </Badge>
                        {canUpdateUser && subject !== undefined && (
                            <TestClockPanel userId={userId} offsetSeconds={subject.test_clock_offset_seconds} />
                        )}
                    </Group>
                )}
            </PageHeader>

            <Tabs value={tab} onChange={(value) => { void setTab(value as (typeof TIMELINE_TABS)[number]); }}>
                <Tabs.List>
                    <Tabs.Tab value="history" leftSection={<IconHistory size={16} />}>
                        History
                    </Tabs.Tab>
                    <Tabs.Tab
                        value="upcoming"
                        leftSection={<IconCalendarEvent size={16} />}
                        rightSection={outlook !== undefined ? <Badge variant="light" color="gray" size="sm">{outlook.upcoming.length}</Badge> : null}
                    >
                        Coming up
                    </Tabs.Tab>
                    <Tabs.Tab
                        value="not-done"
                        leftSection={<IconCircleX size={16} />}
                        rightSection={outlook !== undefined ? <Badge variant="light" color="gray" size="sm">{outlook.notDone.length}</Badge> : null}
                    >
                        Did not happen
                    </Tabs.Tab>
                </Tabs.List>

                <Tabs.Panel value="history" pt="md">
                    <Stack gap="md">
                        <UserTimelineFilters
                            filters={filters}
                            onApply={(next) => {
                                void setUrlFilters({
                                    view: next.view,
                                    action: next.actionId,
                                    from: next.from,
                                    to: next.to,
                                });
                            }}
                            onReset={resetFilters}
                            actionOptions={actionOptions}
                            onRefresh={() => Promise.all([timelineQuery.refetch(), outlookQuery.refetch()])}
                        />

                        {timelineQuery.isLoading && (
                            <Stack gap="sm" aria-busy="true" aria-label="Loading the history">
                                <Skeleton height={44} radius="md" />
                                <Skeleton height={44} radius="md" />
                                <Skeleton height={44} radius="md" />
                            </Stack>
                        )}

                        {timelineQuery.isError && !notFound && (
                            <Alert color="red" title="Could not load the history">
                                {describeApiError(firstError, 'The participant timeline could not be loaded.')}
                            </Alert>
                        )}

                        {subject !== undefined && !timelineQuery.isLoading && loadedEvents.length > 0 && (
                            <UserTimelineHistory events={loadedEvents} subject={subject} links={detailLinks} />
                        )}

                        {subject !== undefined && !timelineQuery.isLoading && loadedEvents.length === 0 && (
                            <Paper withBorder radius="md" p="lg">
                                {isFiltered ? (
                                    <EmptyState
                                        title="Nothing matches these filters"
                                        description="Try another view or date range."
                                        action={
                                            <Button variant="light" size="xs" onClick={resetFilters}>
                                                Show everything
                                            </Button>
                                        }
                                    />
                                ) : (
                                    <EmptyState
                                        title="Nothing has happened yet"
                                        description="Forms they fill in, messages and tasks planned for them and group changes will show here."
                                    />
                                )}
                            </Paper>
                        )}

                        <Stack gap="xs" align="center">
                            {timelineQuery.hasNextPage && (
                                <Button
                                    variant="light"
                                    size="xs"
                                    onClick={fetchNextIfNeeded}
                                    loading={timelineQuery.isFetchingNextPage}
                                >
                                    Load older events
                                </Button>
                            )}
                            {!timelineQuery.hasNextPage && loadedEvents.length > 0 && (
                                <Text size="xs" c="dimmed" data-testid="timeline-end">
                                    Start of the timeline
                                </Text>
                            )}
                            <div ref={sentinelRef} aria-hidden style={{ height: 1, width: '100%' }} />
                        </Stack>
                    </Stack>
                </Tabs.Panel>

                <Tabs.Panel value="upcoming" pt="md">
                    <UserTimelineOutlook
                        show="upcoming"
                        outlook={outlook}
                        isLoading={outlookQuery.isLoading}
                        errorText={outlookQuery.isError ? describeApiError(outlookQuery.error, 'The job lines could not be loaded.') : null}
                        truncated={outlookData?.truncated === true}
                        nowMs={outlookNow}
                    />
                </Tabs.Panel>

                <Tabs.Panel value="not-done" pt="md">
                    <UserTimelineOutlook
                        show="notDone"
                        outlook={outlook}
                        isLoading={outlookQuery.isLoading}
                        errorText={outlookQuery.isError ? describeApiError(outlookQuery.error, 'The job lines could not be loaded.') : null}
                        truncated={outlookData?.truncated === true}
                        nowMs={outlookNow}
                    />
                </Tabs.Panel>
            </Tabs>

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
                title={subject !== undefined ? `History · groups and roles · ${subject.label}` : 'Group and role history'}
            />
        </Stack>
    );
}
