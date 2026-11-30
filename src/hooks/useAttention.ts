/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The Needs attention list (contract C13) and its open count for the dashboard badge.
 *
 * Both read the same root, `ATTENTION_ALL`: the `attention` change tag (live sync) and a "Mark as
 * handled" refresh every variant at once. The list is not polled (rule 6.3).
 *
 * @module hooks/useAttention
 */
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { AdminAttentionApi, type IAttentionListParams } from '../api/admin/attention.api';
import { REACT_QUERY_CONFIG, refetchOnMountWhenInvalidated } from '../config/react-query.config';
import { describeApiError } from '../utils/api-error-texts';

export const ATTENTION_QUERY_KEYS = {
    all: REACT_QUERY_CONFIG.QUERY_KEYS.ATTENTION_ALL,
    lists: () => [...ATTENTION_QUERY_KEYS.all, 'list'] as const,
    list: (params: IAttentionListParams) => [...ATTENTION_QUERY_KEYS.lists(), params] as const,
    openCount: () => [...ATTENTION_QUERY_KEYS.all, 'open-count'] as const,
};

/** One page of the Needs attention list, open or resolved. */
export function useAttentionList(params: IAttentionListParams, { enabled = true }: { enabled?: boolean } = {}) {
    return useQuery({
        queryKey: ATTENTION_QUERY_KEYS.list(params),
        queryFn: () => AdminAttentionApi.list(params),
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME.staleTime,
        refetchOnMount: refetchOnMountWhenInvalidated,
        placeholderData: keepPreviousData,
        enabled,
    });
}

/**
 * The number of open items (the dashboard badge). One item asks for a page of one entry: the
 * answer carries `open_count` whatever the page holds.
 */
export function useAttentionOpenCount({ enabled = true }: { enabled?: boolean } = {}) {
    return useQuery({
        queryKey: ATTENTION_QUERY_KEYS.openCount(),
        queryFn: async () => (await AdminAttentionApi.list({ status: 'open', page: 1, page_size: 1 })).open_count,
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
        refetchOnMount: refetchOnMountWhenInvalidated,
        enabled,
    });
}

/** Close an item by hand with a note (`resolution: "handled"`). */
export function useResolveAttention() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ itemId, note }: { itemId: number; note: string }) => AdminAttentionApi.resolve(itemId, note),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ATTENTION_QUERY_KEYS.all });
            notifications.show({ title: 'Marked as handled', message: 'The item was closed and your note was kept.', color: 'green' });
        },
        onError: (error: unknown) => {
            notifications.show({
                title: 'Could not mark as handled',
                message: describeApiError(error, 'The item could not be closed.'),
                color: 'red',
            });
        },
    });
}
