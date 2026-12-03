/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type { IRevisionHistoryData, IRevisionHistoryResponse } from '../../shared';
import type { TRevisionHistoryKind } from '../../types/common/revision-history.types';

/** One history route per kind of the journal; the record's own id is the only argument. */
const HISTORY_ENDPOINTS = {
    group: API_CONFIG.ENDPOINTS.ADMIN_GROUPS_HISTORY,
    role: API_CONFIG.ENDPOINTS.ADMIN_ROLES_HISTORY,
    asset: API_CONFIG.ENDPOINTS.ADMIN_ASSETS_HISTORY,
    page_access: API_CONFIG.ENDPOINTS.ADMIN_PAGES_ACCESS_HISTORY,
    membership: API_CONFIG.ENDPOINTS.ADMIN_USERS_MEMBERSHIPS_HISTORY,
    action: API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_HISTORY,
    navigation_item: API_CONFIG.ENDPOINTS.ADMIN_NAVIGATION_MENU_ITEM_HISTORY,
} satisfies Record<TRevisionHistoryKind, unknown>;

/**
 * The revision history of one item of the journal (contract C2): newest first, with who changed
 * it, when, through which door and how many parts changed. The same list for a group, a role, an
 * asset, the access of a page, the memberships of a user and an action; the content of a version
 * is not part of a header.
 *
 * The server reads `page_size` on every one of these routes (some reference pages say `pageSize`).
 */
export const AdminRevisionHistoryApi = {
    async list(kind: TRevisionHistoryKind, id: number, page = 1, pageSize = 20): Promise<IRevisionHistoryData> {
        const response = await permissionAwareApiClient.get<IRevisionHistoryResponse>(
            HISTORY_ENDPOINTS[kind],
            id,
            { params: { page, page_size: pageSize } },
        );
        return response.data.data;
    },
};
