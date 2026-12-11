/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The global values (`{{globals.<name>}}`) for admins: every variable with its text per language
 * (`GET /admin/texts/global`), and the save (`PUT /admin/texts/global`).
 *
 * @module hooks/useAdminGlobalTexts
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminTextsApi } from '../api/admin/texts.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import type { IGlobalTextsSaveEntry } from '../shared';

const QUERY_KEYS = REACT_QUERY_CONFIG.QUERY_KEYS;

/** Every global value in every language. Real time: another admin's change shows when the screen opens again. */
export function useAdminGlobalTexts(enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.ADMIN_GLOBAL_TEXTS,
        queryFn: () => AdminTextsApi.getGlobalTexts(),
        ...REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME,
        enabled,
    });
}

/**
 * Writes the given texts (`content: null` removes one; a variable without texts is gone). The answer is the whole set
 * after the save; it replaces the cached set. Pages that use a global value are told by the `global_values` sync tag.
 */
export function useSaveGlobalTexts() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (entries: IGlobalTextsSaveEntry[]) => AdminTextsApi.saveGlobalTexts({ entries }),
        onSuccess: (data) => {
            queryClient.setQueryData(QUERY_KEYS.ADMIN_GLOBAL_TEXTS, data);
        },
    });
}
