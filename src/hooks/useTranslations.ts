/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Translation workbench reads (summary, entries, pages to publish).
 *
 * @module hooks/useTranslations
 */

import { useEffect } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminTranslationsApi } from '../api/admin/translations.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import { LANGUAGE_INDEPENDENT_ID, type ITranslationEntriesQuery } from '../shared';
import { subscribeSyncTags } from '../utils/sync-tags.utils';

const QUERY_KEYS = REACT_QUERY_CONFIG.QUERY_KEYS;

/** Tags that mean a unit or its publish state may have moved. */
function isTranslationSyncTag(tag: string): boolean {
    return (
        tag === 'navigation' ||
        tag === 'global_values' ||
        tag.startsWith('page_draft:') ||
        tag.startsWith('page:') ||
        tag.startsWith('table:')
    );
}

/** Keep open translation lists fresh when pages, menus or tables change elsewhere. */
export function useTranslationLiveUpdates(): void {
    const queryClient = useQueryClient();
    useEffect(() => {
        return subscribeSyncTags((tags) => {
            if (!tags.some(isTranslationSyncTag)) {
                return;
            }
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TRANSLATIONS_ALL });
        });
    }, [queryClient]);
}

/**
 * The texts change in every item's own editor (page editor, actions, menus,
 * records), and those writers do not know this screen. Each read therefore
 * uses the REAL_TIME tier (stale, refetch on mount; F471 / F472).
 */
export function useTranslationSummary(enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.TRANSLATIONS_SUMMARY,
        queryFn: () => AdminTranslationsApi.getSummary(),
        ...REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME,
        enabled,
    });
}

export function useTranslationEntries(query: ITranslationEntriesQuery | null) {
    return useQuery({
        queryKey: query
            ? [
                  ...QUERY_KEYS.TRANSLATIONS_ENTRIES(query.language_id),
                  query.kind ?? null,
                  query.status ?? 'missing',
                  query.q ?? null,
                  query.page ?? 1,
                  query.per_page ?? 50,
              ]
            : [...QUERY_KEYS.TRANSLATIONS_ALL, 'entries', 'disabled'],
        queryFn: () => AdminTranslationsApi.getEntries(query!),
        ...REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME,
        placeholderData: keepPreviousData,
        enabled: query !== null && query.language_id > LANGUAGE_INDEPENDENT_ID,
    });
}

export function useTranslationUnpublished(enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.TRANSLATIONS_UNPUBLISHED,
        queryFn: () => AdminTranslationsApi.getUnpublished(),
        ...REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME,
        enabled,
    });
}
