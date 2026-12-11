/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The revision history of one journal item (contract C2): a group, a role, an asset, the access of a
 * page, the memberships of a user or an action. One hook for every kind, one cache root.
 *
 * @module hooks/useRevisionHistory
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AdminRevisionHistoryApi } from '../api/admin/revision-history.api';
import { isHistoryItemId } from '../utils/revision-history.utils';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import type { TRevisionHistoryKind } from '../types/common/revision-history.types';

export const REVISION_HISTORY_QUERY_KEYS = {
    all: REACT_QUERY_CONFIG.QUERY_KEYS.REVISION_HISTORY_ALL,
    item: (kind: TRevisionHistoryKind, id: number | string | null) => [...REVISION_HISTORY_QUERY_KEYS.all, kind, id] as const,
    page: (kind: TRevisionHistoryKind, id: number | string | null, page: number, pageSize: number) =>
        [...REVISION_HISTORY_QUERY_KEYS.item(kind, id), page, pageSize] as const,
};

/**
 * One page of the history of an item, newest first. A dialog that is always mounted passes
 * `enabled: opened`, so the history is read when someone opens it.
 */
export function useRevisionHistory(
    kind: TRevisionHistoryKind,
    id: number | string | null,
    { page = 1, pageSize = 20, enabled = true }: { page?: number; pageSize?: number; enabled?: boolean } = {},
) {
    return useQuery({
        queryKey: REVISION_HISTORY_QUERY_KEYS.page(kind, id, page, pageSize),
        queryFn: () => AdminRevisionHistoryApi.list(kind, id, page, pageSize),
        ...REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME,
        placeholderData: keepPreviousData,
        enabled: enabled && isHistoryItemId(kind, id),
    });
}
