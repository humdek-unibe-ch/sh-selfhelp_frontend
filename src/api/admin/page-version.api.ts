/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Page Version API Client
 * Handles all page versioning and publishing operations
 */

import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import { type IBaseApiResponse } from '../../types/responses/common/response-envelope.types';
import {
    type IPublishVersionRequest,
    type IVersionListParams,
    type IVersionDetailsParams,
    type IVersionCompareParams
} from '../../types/requests/admin/page-version.types';
import {
    type IPageVersion,
    type IVersionHistoryResponse,
    type IVersionComparisonResponse,
    type IPublishResponse,
    type IUnpublishedChangesResponse
} from '../../types/responses/admin/page-version.types';

export const PageVersionApi = {
    /**
     * Publish a new version from current page state
     */
    async publishNewVersion(pageId: number, data?: IPublishVersionRequest): Promise<IPublishResponse> {
        const response = await permissionAwareApiClient.post<IBaseApiResponse<IPublishResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGE_VERSIONS_PUBLISH,
            data || {},
            pageId,
        );
        return response.data.data;
    },

    /**
     * Publish a specific existing version
     */
    async publishSpecificVersion(pageId: number, versionId: number): Promise<IPublishResponse> {
        const response = await permissionAwareApiClient.post<IBaseApiResponse<IPublishResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGE_VERSIONS_PUBLISH_SPECIFIC,
            pageId,
            versionId,
            {}
        );
        return response.data.data;
    },

    /**
     * Unpublish current version (revert to draft mode)
     */
    async unpublishPage(pageId: number): Promise<{ message: string }> {
        const response = await permissionAwareApiClient.post<IBaseApiResponse<{ message: string }>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGE_VERSIONS_UNPUBLISH,
            pageId,
            {}
        );
        return response.data.data;
    },

    /**
     * List all versions for a page
     */
    async listVersions(pageId: number, params?: IVersionListParams): Promise<IVersionHistoryResponse> {
        const queryParams: Record<string, string> = {};
        if (params?.limit) queryParams.limit = params.limit.toString();
        if (params?.offset) queryParams.offset = params.offset.toString();

        const response = await permissionAwareApiClient.get<IBaseApiResponse<IVersionHistoryResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGE_VERSIONS_LIST,
            pageId,
            { params: queryParams }
        );
        return response.data.data;
    },

    /**
     * Get specific version details
     */
    async getVersion(pageId: number, versionId: number, params?: IVersionDetailsParams): Promise<IPageVersion> {
        const queryParams: Record<string, string> = {};
        if (params?.include_page_json) queryParams.include_page_json = 'true';

        const response = await permissionAwareApiClient.get<IBaseApiResponse<IPageVersion>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGE_VERSIONS_GET_ONE,
            pageId,
            versionId,
            { params: queryParams }
        );
        return response.data.data;
    },

    /**
     * Compare current draft with a specific version
     */
    async compareDraftWithVersion(
        pageId: number,
        versionId: number,
        format: 'unified' | 'side_by_side' | 'json_patch' | 'summary' = 'side_by_side',
        includePageJson = false
    ): Promise<IVersionComparisonResponse> {
        const params: Record<string, string> = { format };
        if (includePageJson) params.include_page_json = 'true';
        const response = await permissionAwareApiClient.get<IBaseApiResponse<IVersionComparisonResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGE_VERSIONS_COMPARE_DRAFT,
            pageId,
            versionId,
            { params }
        );
        return response.data.data;
    },

    /**
     * Check if page has unpublished changes (fast hash-based check)
     */
    async hasUnpublishedChanges(pageId: number): Promise<IUnpublishedChangesResponse> {
        const response = await permissionAwareApiClient.get<IBaseApiResponse<IUnpublishedChangesResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGE_VERSIONS_HAS_CHANGES,
            pageId
        );
        return response.data.data;
    },

    /**
     * Compare two versions
     */
    async compareVersions(
        pageId: number,
        version1Id: number,
        version2Id: number,
        params?: IVersionCompareParams
    ): Promise<IVersionComparisonResponse> {
        const queryParams: Record<string, string> = {};
        if (params?.format) queryParams.format = params.format;
        if (params?.include_page_json) queryParams.include_page_json = 'true';

        const response = await permissionAwareApiClient.get<IBaseApiResponse<IVersionComparisonResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGE_VERSIONS_COMPARE,
            pageId,
            version1Id,
            version2Id,
            { params: queryParams }
        );
        return response.data.data;
    },

    /**
     * Delete a version
     */
    async deleteVersion(pageId: number, versionId: number): Promise<{ message: string }> {
        const response = await permissionAwareApiClient.delete<IBaseApiResponse<{ message: string }>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGE_VERSIONS_DELETE,
            pageId,
            versionId
        );
        return response.data.data;
    }
};

