/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type { IManagedUsersData, IManagedUsersQuery, IManagedUsersResponse } from '../../shared';

/**
 * The participants the signed-in person manages (contract C6): the data of the picker above a form
 * that has "Allow entry on behalf" switched on. Needs `form.on_behalf`; labels only, never an
 * e-mail address or a code. At most 50 per page.
 */
export const ManagedUsersApi = {
    async list(query: IManagedUsersQuery = {}): Promise<IManagedUsersData> {
        const params: Record<string, string> = {};
        if (query.search) params.search = query.search;
        if (query.page) params.page = String(query.page);
        if (query.page_size) params.page_size = String(query.page_size);
        if (query.group_ids && query.group_ids.length > 0) params.group_ids = query.group_ids.join(',');
        const response = await permissionAwareApiClient.get<IManagedUsersResponse>(
            API_CONFIG.ENDPOINTS.USERS_MANAGED,
            { params },
        );
        return response.data.data;
    },
};
