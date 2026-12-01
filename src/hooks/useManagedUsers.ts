/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The participants the signed-in person manages (contract C6): the picker above a form with "Allow
 * entry on behalf". Needs `form.on_behalf`; labels only.
 *
 * @module hooks/useManagedUsers
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ManagedUsersApi } from '../api/frontend/managed-users.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import type { IManagedUsersQuery } from '../shared';

export const MANAGED_USERS_QUERY_KEYS = {
    all: REACT_QUERY_CONFIG.QUERY_KEYS.MANAGED_USERS_ALL,
    list: (query: IManagedUsersQuery) => [...MANAGED_USERS_QUERY_KEYS.all, query] as const,
};

/** One page of managed participants. Pass `enabled: false` for a caller without `form.on_behalf`. */
export function useManagedUsers(query: IManagedUsersQuery, { enabled = true }: { enabled?: boolean } = {}) {
    return useQuery({
        queryKey: MANAGED_USERS_QUERY_KEYS.list(query),
        queryFn: () => ManagedUsersApi.list(query),
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
        placeholderData: keepPreviousData,
        enabled,
    });
}
