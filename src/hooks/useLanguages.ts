/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Custom hook for managing languages data.
 * Provides functionality to fetch and cache available languages from the API
 * with optimized caching. Supports both authenticated and public access.
 *
 * @module hooks/useLanguages
 */

import { useQuery } from '@tanstack/react-query';
import { permissionAwareApiClient } from '../api/base.api';
import { AdminLanguageApi } from '../api/admin/language.api';
import { AdminRestoreApi } from '../api/admin/restore.api';
import { API_CONFIG } from '../config/api.config';
import { type IBaseApiResponse } from '../types/responses/common/response-envelope.types';
import { type ILanguage } from '../types/responses/admin/languages.types';
import type { TDeletedFilter } from '../types/common/deleted.types';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import { useAuth } from './useAuth';
import { AdminApi } from '../api/admin';
import { useRestoreMutation } from './mutations/useRestoreMutation';

/**
 * A single frozen reference used whenever the query has no data yet.
 *
 * WHY THIS MATTERS: if we return `data || []` from a hook, every render
 * produces a *new* `[]` reference while `data` is still `undefined`. Any
 * consumer that depends on `languages` via `useEffect` / `useMemo` will
 * then see a changed dependency on every render and loop — we hit exactly
 * this in `LanguageTabsWrapper` (infinite `setState` in an effect depending
 * on `languages`). A frozen, module-level empty array keeps the reference
 * stable across renders.
 */
const EMPTY_LANGUAGES: readonly ILanguage[] = Object.freeze([]) as readonly ILanguage[];

/**
 * The CMS default language: the row the server marks `isDefault` (D261). The first row stands in only for a server
 * that does not send the flag.
 */
export function pickDefaultLanguage(languages: readonly ILanguage[] | undefined): ILanguage | null {
    return languages?.find((language) => language.isDefault) ?? languages?.[0] ?? null;
}


/**
 * Hook for fetching admin languages from /admin/languages endpoint
 * Requires authentication and admin permissions
 * @returns Object containing admin languages data and query state
 */
export function useAdminLanguages() {
    const { isAuthenticated } = useAuth();

    const { data, isLoading, error } = useQuery({
        queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.LANGUAGES,
        queryFn: async (): Promise<ILanguage[]> => {
            return await AdminApi.getLanguages();
        },
        enabled: !!isAuthenticated,
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.LANGUAGES.staleTime,
        gcTime: REACT_QUERY_CONFIG.CACHE_TIERS.LANGUAGES.gcTime,
        retry: REACT_QUERY_CONFIG.DEFAULT_OPTIONS.queries.retry,
    });

    return {
        languages: (data ?? EMPTY_LANGUAGES) as ILanguage[],
        isLoading,
        error,
        defaultLanguage: pickDefaultLanguage(data),
    };
}

/**
 * Admin languages list for the Languages screen, including the optional `deleted` filter (C3).
 * Editors keep using {@link useAdminLanguages} (live only).
 */
export function useAdminLanguagesList(params: { deleted?: TDeletedFilter } = {}) {
    const { isAuthenticated } = useAuth();
    const deleted = params.deleted ?? 'exclude';

    const { data, isLoading, error } = useQuery({
        queryKey: [...REACT_QUERY_CONFIG.QUERY_KEYS.LANGUAGES, 'list', deleted],
        queryFn: async (): Promise<ILanguage[]> => {
            return await AdminLanguageApi.getLanguages(
                deleted === 'exclude' ? undefined : { deleted },
            );
        },
        enabled: !!isAuthenticated,
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.LANGUAGES.staleTime,
        gcTime: REACT_QUERY_CONFIG.CACHE_TIERS.LANGUAGES.gcTime,
        retry: REACT_QUERY_CONFIG.DEFAULT_OPTIONS.queries.retry,
    });

    return {
        languages: (data ?? EMPTY_LANGUAGES) as ILanguage[],
        isLoading,
        error,
    };
}

/** Bring a marked-deleted language back (C3); `409 name_taken` while a live locale holds its locale. */
export function useRestoreLanguage() {
    return useRestoreMutation<number>({
        kindLabel: 'Language',
        restore: (id) => AdminRestoreApi.language(id),
        invalidate: [
            REACT_QUERY_CONFIG.QUERY_KEYS.LANGUAGES,
            REACT_QUERY_CONFIG.QUERY_KEYS.PUBLIC_LANGUAGES,
        ],
    });
}

/**
 * Hook for fetching public languages from /languages endpoint
 * No authentication required
 * @returns Object containing public languages data and query state
 */
export function usePublicLanguages() {
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PUBLIC_LANGUAGES,
        queryFn: async (): Promise<ILanguage[]> => {
            const response = await permissionAwareApiClient.get<IBaseApiResponse<ILanguage[]>>(API_CONFIG.ENDPOINTS.LANGUAGES);
            return response.data.data;
        },
        enabled: true,
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.LANGUAGES.staleTime,
        gcTime: REACT_QUERY_CONFIG.CACHE_TIERS.LANGUAGES.gcTime,
        retry: REACT_QUERY_CONFIG.DEFAULT_OPTIONS.queries.retry,
    });

    return {
        languages: (data ?? EMPTY_LANGUAGES) as ILanguage[],
        isLoading,
        error,
        refetch,
        defaultLanguage: pickDefaultLanguage(data),
    };
}
