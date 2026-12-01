/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The participant timeline (contract C7) as an infinite list over the server's cursor, and the test
 * clock of a test participant (C11).
 *
 * @module hooks/useUserTimeline
 */
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { AdminTimelineApi, type IUserTimelineParams } from '../api/admin/timeline.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import { describeApiError } from '../utils/api-error-texts';
import type { ITestClockRequest } from '../shared';

/** What narrows a timeline. The cursor is not part of it: it is the page parameter. */
export type TUserTimelineFilters = Omit<IUserTimelineParams, 'cursor'>;

export const USER_TIMELINE_QUERY_KEYS = {
    all: REACT_QUERY_CONFIG.QUERY_KEYS.USER_TIMELINE_ALL,
    forUser: (userId: number) => [...USER_TIMELINE_QUERY_KEYS.all, userId] as const,
    list: (userId: number, filters: TUserTimelineFilters) => [...USER_TIMELINE_QUERY_KEYS.forUser(userId), filters] as const,
};

/** The pages of a participant's timeline, newest first; `fetchNextPage` follows `next_cursor`. */
export function useUserTimeline(userId: number, filters: TUserTimelineFilters, { enabled = true }: { enabled?: boolean } = {}) {
    return useInfiniteQuery({
        queryKey: USER_TIMELINE_QUERY_KEYS.list(userId, filters),
        queryFn: ({ pageParam }) => AdminTimelineApi.getTimeline(userId, { ...filters, cursor: pageParam }),
        initialPageParam: null as string | null,
        getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME.staleTime,
        enabled: enabled && userId > 0,
    });
}

/** Move the clock of a test participant forward, or put it back to real time. */
export function useMoveTestClock(userId: number) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (body: ITestClockRequest) => AdminTimelineApi.moveTestClock(userId, body),
        onSuccess: (data, body) => {
            // The clock moves what is due, so the timeline and the jobs change; the user lists show the offset.
            void queryClient.invalidateQueries({ queryKey: USER_TIMELINE_QUERY_KEYS.forUser(userId) });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SCHEDULED_JOBS_ALL });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SCHEDULED_JOBS_STATS });
            notifications.show({
                title: body.reset ? 'Clock reset' : 'Clock moved',
                message: body.reset
                    ? 'The test participant is back on the real time.'
                    : `The clock is now ${formatClockOffset(data.test_clock_offset_seconds)} ahead. Jobs that became due run on the next scheduler tick.`,
                color: 'green',
            });
        },
        onError: (error: unknown) => {
            notifications.show({
                title: 'Could not move the clock',
                message: describeApiError(error, 'The clock of the test participant could not be changed.'),
                color: 'red',
            });
        },
    });
}

/** "2 days 3 hours" for a clock offset in seconds; "0 hours" for none. */
export function formatClockOffset(seconds: number): string {
    const total = Math.max(0, Math.round(seconds));
    const days = Math.floor(total / 86_400);
    const hours = Math.floor((total % 86_400) / 3_600);
    const parts: string[] = [];
    if (days > 0) parts.push(`${days} day${days === 1 ? '' : 's'}`);
    if (hours > 0 || parts.length === 0) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
    return parts.join(' ');
}
