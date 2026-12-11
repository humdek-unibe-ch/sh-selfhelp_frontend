/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The text store's admin routes: the system texts (overrides of the built-in catalogue) and the global values
 * (`{{globals.<name>}}`). Both read with `admin.text.read` and write with `admin.text.update`.
 *
 * @module api/admin/texts.api
 */

import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type { IBaseApiResponse } from '../../types/responses/common/response-envelope.types';
import type {
    IGlobalTextsResponse,
    IGlobalTextsSaveRequest,
    IRevisionHistoryData,
    IRevisionHistoryResponse,
    ISystemTextsAdminResponse,
    ISystemTextsSaveRequest,
} from '../../shared';

export const AdminTextsApi = {
    /** Every system text with its value, source and override in every real language, sorted by key. */
    async getSystemTexts(): Promise<ISystemTextsAdminResponse> {
        const response = await permissionAwareApiClient.get<IBaseApiResponse<ISystemTextsAdminResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_TEXTS_SYSTEM_GET,
        );
        return response.data.data;
    },

    /**
     * Writes or resets overrides (`content: null` resets); answers the whole list after the save. A text that drops a
     * required `{{variable}}` is refused with `400 placeholder_missing` and the server's `message`.
     */
    async saveSystemTexts(body: ISystemTextsSaveRequest): Promise<ISystemTextsAdminResponse> {
        const response = await permissionAwareApiClient.put<IBaseApiResponse<ISystemTextsAdminResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_TEXTS_SYSTEM_SAVE,
            body,
        );
        return response.data.data;
    },

    /** Every global value with its text per language, sorted by key. */
    async getGlobalTexts(): Promise<IGlobalTextsResponse> {
        const response = await permissionAwareApiClient.get<IBaseApiResponse<IGlobalTextsResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_TEXTS_GLOBAL_GET,
        );
        return response.data.data;
    },

    /** Writes global values (`content: null` removes a text; texts not named stay); answers the whole set. */
    async saveGlobalTexts(body: IGlobalTextsSaveRequest): Promise<IGlobalTextsResponse> {
        const response = await permissionAwareApiClient.put<IBaseApiResponse<IGlobalTextsResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_TEXTS_GLOBAL_SAVE,
            body,
        );
        return response.data.data;
    },

    /** The history of the global values (journal kind `global_values`), newest first. */
    async getGlobalTextsHistory(page = 1, pageSize = 20): Promise<IRevisionHistoryData> {
        const response = await permissionAwareApiClient.get<IRevisionHistoryResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_TEXTS_GLOBAL_HISTORY,
            { params: { page, page_size: pageSize } },
        );
        return response.data.data;
    },
};
