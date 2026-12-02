/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Restore a page that was only marked deleted (contract C3).
 *
 * @module hooks/usePageRestore
 */
import { AdminRestoreApi } from '../api/admin/restore.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import { useRestoreMutation } from './mutations/useRestoreMutation';

export interface IRestorePageVariables {
    pageId: number;
    keyword?: string;
}

/** Restores a marked-deleted page; `409 name_taken` uses the shared toast wording. */
export function useRestorePage() {
    return useRestoreMutation<IRestorePageVariables>({
        kindLabel: 'Page',
        restore: ({ pageId }) => AdminRestoreApi.page(pageId),
        itemLabel: ({ keyword }) => keyword,
        invalidate: [
            REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_PAGES,
            REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_NAVIGATION_ALL,
        ],
    });
}