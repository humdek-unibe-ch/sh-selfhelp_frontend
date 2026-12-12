/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Admin Language API client for handling language-related admin operations.
 * Provides methods for managing languages in the admin interface.
 *
 * @module api/admin/language.api
 */

import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import { type TLanguagesResponse, type TLanguageResponse, type ILanguage } from '../../types/responses/admin/languages.types';
import { type ICreateLanguageRequest, type IUpdateLanguageRequest } from '../../types/requests/admin/languages.types';
import type { TDeletedFilter } from '../../types/common/deleted.types';

export const AdminLanguageApi = {
    /**
     * Fetches admin languages. Optional `deleted` matches the roles list (`exclude` default, `include` / `only`).
     * @returns {Promise<ILanguage[]>} Array of languages
     * @throws {Error} When API request fails
     */
    async getLanguages(params?: { deleted?: TDeletedFilter }): Promise<ILanguage[]> {
        const searchParams = new URLSearchParams();
        if (params?.deleted) searchParams.append('deleted', params.deleted);

        const response = await permissionAwareApiClient.get<TLanguagesResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_LANGUAGES_GET_ALL,
            { params: Object.fromEntries(searchParams) },
        );
        return response.data.data;
    },

    /**
     * Creates a new language.
     * @param {ICreateLanguageRequest} languageData - Language data to create
     * @returns {Promise<ILanguage>} Created language
     * @throws {Error} When API request fails
     */
    async createLanguage(languageData: ICreateLanguageRequest): Promise<ILanguage> {
        const response = await permissionAwareApiClient.post<TLanguageResponse>(API_CONFIG.ENDPOINTS.ADMIN_LANGUAGES_CREATE, languageData);
        return response.data.data;
    },

    /**
     * Updates an existing language.
     * @param {number} languageId - The ID of the language to update
     * @param {IUpdateLanguageRequest} languageData - Updated language data
     * @returns {Promise<ILanguage>} Updated language
     * @throws {Error} When API request fails
     */
    async updateLanguage(languageId: number, languageData: IUpdateLanguageRequest): Promise<ILanguage> {
        const response = await permissionAwareApiClient.put<TLanguageResponse>(API_CONFIG.ENDPOINTS.ADMIN_LANGUAGES_UPDATE, languageData, languageId);
        return response.data.data;
    },

    /**
     * Deletes a language.
     * @param {number} languageId - The ID of the language to delete
     * @returns {Promise<{ success: boolean }>} Success status
     * @throws {Error} When API request fails
     */
    async deleteLanguage(languageId: number): Promise<{ success: boolean }> {
        const response = await permissionAwareApiClient.delete(API_CONFIG.ENDPOINTS.ADMIN_LANGUAGES_DELETE, languageId);
        return { success: response.status === 204 || response.status === 200 };
    }
}; 