/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type { IAdminRestoredData, IAdminRestoredResponse } from '../../shared';

/**
 * Bring a marked-deleted item back (contract C3, rule 5.6c). Nothing was removed when it was
 * deleted: a restore needs the delete right and grant of the kind and answers
 * `409 name_taken` (`data.kind`, `data.name`) when a live item took the name meanwhile.
 * An action is restored through `AdminActionApi.restoreAction`.
 */
export const AdminRestoreApi = {
    async page(pageId: number): Promise<IAdminRestoredData> {
        const response = await permissionAwareApiClient.post<IAdminRestoredResponse>(API_CONFIG.ENDPOINTS.ADMIN_PAGES_RESTORE, {}, pageId);
        return response.data.data;
    },

    async asset(assetId: number): Promise<IAdminRestoredData> {
        const response = await permissionAwareApiClient.post<IAdminRestoredResponse>(API_CONFIG.ENDPOINTS.ADMIN_ASSETS_RESTORE, {}, assetId);
        return response.data.data;
    },

    /** 409 (not `name_taken`) when the parent folder is marked deleted itself: restore the parent first. */
    async assetFolder(folderId: number): Promise<IAdminRestoredData> {
        const response = await permissionAwareApiClient.post<IAdminRestoredResponse>(API_CONFIG.ENDPOINTS.ADMIN_ASSET_FOLDERS_RESTORE, {}, folderId);
        return response.data.data;
    },

    async group(groupId: number): Promise<IAdminRestoredData> {
        const response = await permissionAwareApiClient.post<IAdminRestoredResponse>(API_CONFIG.ENDPOINTS.ADMIN_GROUPS_RESTORE, {}, groupId);
        return response.data.data;
    },

    async role(roleId: number): Promise<IAdminRestoredData> {
        const response = await permissionAwareApiClient.post<IAdminRestoredResponse>(API_CONFIG.ENDPOINTS.ADMIN_ROLES_RESTORE, {}, roleId);
        return response.data.data;
    },

    async language(languageId: number): Promise<IAdminRestoredData> {
        const response = await permissionAwareApiClient.post<IAdminRestoredResponse>(API_CONFIG.ENDPOINTS.ADMIN_LANGUAGES_RESTORE, {}, languageId);
        return response.data.data;
    },

    async cmsApp(appId: number): Promise<IAdminRestoredData> {
        const response = await permissionAwareApiClient.post<IAdminRestoredResponse>(API_CONFIG.ENDPOINTS.ADMIN_CMS_APPS_RESTORE, {}, appId);
        return response.data.data;
    },

    async dataTable(tableId: number): Promise<IAdminRestoredData> {
        const response = await permissionAwareApiClient.post<IAdminRestoredResponse>(API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_RESTORE, {}, tableId);
        return response.data.data;
    },

    async dataColumn(tableId: number, columnId: number): Promise<IAdminRestoredData> {
        const response = await permissionAwareApiClient.post<IAdminRestoredResponse>(API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_COLUMN_RESTORE, {}, tableId, columnId);
        return response.data.data;
    },
};
