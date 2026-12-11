/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The system texts of the catalogue for admins: every key with its value, source and override per language
 * (`GET /admin/texts/system`), and the save of overrides (`PUT /admin/texts/system`).
 *
 * @module hooks/useAdminSystemTexts
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminTextsApi } from '../api/admin/texts.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import type { ISystemTextsSaveEntry } from '../shared';

const QUERY_KEYS = REACT_QUERY_CONFIG.QUERY_KEYS;

/** Every system text in every real language. Real time: another admin's override shows when the screen opens again. */
export function useAdminSystemTexts(enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.ADMIN_SYSTEM_TEXTS,
        queryFn: () => AdminTextsApi.getSystemTexts(),
        ...REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME,
        enabled,
    });
}

/**
 * Writes the given overrides (`content: null` resets one). The answer is the whole list after the save; it replaces the
 * cached list, and the visitor texts are read again.
 */
export function useSaveSystemTexts() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (entries: ISystemTextsSaveEntry[]) => AdminTextsApi.saveSystemTexts({ entries }),
        onSuccess: (data) => {
            queryClient.setQueryData(QUERY_KEYS.ADMIN_SYSTEM_TEXTS, data);
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SYSTEM_TEXTS_ALL });
        },
    });
}
