/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Admin Section API client for handling section-related admin operations.
 * Provides methods for managing sections in the admin interface.
 * 
 * @module api/admin/section.api
 */

import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import { type IBaseApiResponse } from '../../types/responses/common/response-envelope.types';
import { type TSectionDetailsResponse, type ISectionDetailsData } from '../../types/responses/admin/admin.types';
import type { AxiosRequestConfig } from 'axios';
import {
    type IAddSectionInSectionData,
    type ICreateSectionInPageData,
    type ICreateSectionInSectionData
} from '../../types/requests/admin/create-section.types';
import type { ISectionPage } from '../../types/responses/admin/section-utility.types';

export const AdminSectionApi = {
    /**
     * Adds an existing section to a page
     * @param {number} pageId - The page ID
     * @param {IAddSectionInSectionData[]} sections - The sections to add and data
     * @returns {Promise<unknown>} The created section data
     * @throws {Error} When API request fails
     */
    async addSectionToPage(pageId: number, sections: IAddSectionInSectionData[]): Promise<unknown> {
        const requestBody = {
        sections: sections,
        };
        
        const response = await permissionAwareApiClient.put<IBaseApiResponse<unknown>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGES_ADD_SECTION,
            requestBody,
            pageId
        );
        return response.data.data;
    },

    /**
     * Updates a section (generic update for section content/properties)
     * @param {number} pageId - The page ID
     * @param {number} sectionId - The section ID to update
     * @param {unknown} sectionData - The section data to update
     * @returns {Promise<ISectionDetailsData>} The updated section data (with `reused_values` when a save added option values that records already hold)
     * @throws {Error} When API request fails
     */
    async updateSection(pageId: number, sectionId: number, sectionData: unknown): Promise<ISectionDetailsData> {
        const response = await permissionAwareApiClient.put<IBaseApiResponse<ISectionDetailsData>>(
            API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_UPDATE,
            sectionData,
            pageId,
            sectionId
        );
        return response.data.data;
    },

    /**
     * Removes a section from a page
     * @param {number} pageId - The page ID
     * @param {number} sectionId - The section ID list to remove
     * @returns {Promise<{ success: boolean }>} Success response
     * @throws {Error} When API request fails
     */
    async removeSectionFromPage(pageId: number, sectionId: number): Promise<{ success: boolean }> {
        const response = await permissionAwareApiClient.delete(
            API_CONFIG.ENDPOINTS.ADMIN_PAGES_REMOVE_SECTION,
            pageId,
            sectionId,
        );
        // For 204 No Content responses, return success indicator
        return { success: response.status === 204 || response.status === 200 };
    },

     /**
     * Removes a section from a page
     * @param {number} pageId - The page ID
     * @param {number[]} sectionIds - The section ID list to remove
     * @returns {Promise<{ success: boolean }>} Success response
     * @throws {Error} When API request fails
     */
    async removeBulkSectionsFromPage(pageId: number, sectionIds: number[]): Promise<unknown> {
        const response = await permissionAwareApiClient.delete<IBaseApiResponse<unknown>>(
          API_CONFIG.ENDPOINTS.ADMIN_PAGES_BULK_REMOVE_SECTION,
          pageId,
          {
            data: { sectionIds },
          },
        );
        return response.data?.data ?? {
            success: response.status === 204 || response.status === 200,
            deleted_count: sectionIds.length,
        };
    },

    /**
     * Adds an existing section to another section
     * @param {number} pageId - The page ID
     * @param {number} parentSectionId - The parent section ID
     * @param {IAddSectionInSectionData[]} sections - The sections to add with data
     * @returns {Promise<unknown>} The created section data
     * @throws {Error} When API request fails
     */
    async addSectionToSection(pageId: number, parentSectionId: number, sections: IAddSectionInSectionData[]): Promise<unknown> {
        const requestBody = {
        sections,
        };
        
        const response = await permissionAwareApiClient.put<IBaseApiResponse<unknown>>(
            API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_ADD,
            requestBody,
            pageId,
            parentSectionId
        );
        return response.data.data;
    },

    /**
     * Removes a section from another section
     * @param {number} pageId - The page ID
     * @param {number} parentSectionId - The parent section ID
     * @param {number} childSectionId - The child section ID to remove
     * @returns {Promise<{ success: boolean }>} Success response
     * @throws {Error} When API request fails
     */
    async removeSectionFromSection(pageId: number, parentSectionId: number, childSectionId: number): Promise<{ success: boolean }> {
        const response = await permissionAwareApiClient.delete(
            API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_REMOVE,
            pageId,
            parentSectionId,
            childSectionId
        );
        // For 204 No Content responses, return success indicator
        return { success: response.status === 204 || response.status === 200 };
    },

    /**
     * Creates a new section in a page from a style
     * @param {number} pageId - The page ID
     * @param {ICreateSectionInPageData} sectionData - The section data to create (styleId, position)
     * @returns {Promise<unknown>} The created section data
     * @throws {Error} When API request fails
     */
    async createSectionInPage(pageId: number, sections: ICreateSectionInPageData | ICreateSectionInPageData[]): Promise<unknown> {
        const response = await permissionAwareApiClient.post<IBaseApiResponse<unknown>>(
            API_CONFIG.ENDPOINTS.ADMIN_PAGES_CREATE_SECTION,
            sections,
            pageId
        );
        return response.data.data;
    },

    /**
     * Creates a new section in another section from a style
     * @param {number} pageId - The page ID
     * @param {number} parentSectionId - The parent section ID
     * @param {ICreateSectionInSectionData} sectionData - The section data to create (styleId, position)
     * @returns {Promise<unknown>} The created section data
     * @throws {Error} When API request fails
     */
    async createSectionInSection(
        pageId: number,
        parentSectionId: number,
        sectionData: ICreateSectionInSectionData | ICreateSectionInSectionData[]
    ): Promise<unknown> {
        const response = await permissionAwareApiClient.post<IBaseApiResponse<unknown>>(
            API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_CREATE_CHILD,
            sectionData,
            pageId,
            parentSectionId
        );
        return response.data.data;
    },

    /**
     * Fetches section details for a specific section by ID.
     * @param {number} pageId - The page ID
     * @param {number} sectionId - The section ID to fetch details for
     * @returns {Promise<ISectionDetailsData>} Section details response with section info and fields
     * @throws {Error} When API request fails
     */
    async getSectionDetails(pageId: number, sectionId: number): Promise<ISectionDetailsData> {
        const response = await permissionAwareApiClient.get<TSectionDetailsResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_GET_ONE,
            pageId,
            sectionId
        );
        return response.data.data;
    },

    /**
     * Returns all pages that contain any of the given sections (direct or via ancestor).
     * @param {number[]} sectionIds - One or more section IDs
     */
    async getSectionPages(sectionIds: number[]): Promise<ISectionPage[]> {
        const params = new URLSearchParams();
        for (const id of sectionIds) {
            params.append('ids[]', String(id));
        }
        const response = await permissionAwareApiClient.get<IBaseApiResponse<ISectionPage[]>>(
            API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_PAGES,
            { params },
        );
        return response.data.data ?? [];
    },

    /**
     * Permanently destroys a section everywhere (all pages lose it).
     * @param {number} sectionId - The section ID to delete
     * @returns {Promise<{ success: boolean }>} Success response
     * @throws {Error} When API request fails
     */
    async deleteSection(sectionId: number): Promise<{ success: boolean }> {
        const response = await permissionAwareApiClient.delete(
            API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_DELETE,
            sectionId
        );
        return { success: response.status === 204 || response.status === 200 };
    }
};

// Types for export/import operations
/** The format and the version of a section bundle (the only version the CMS reads). */
export const SECTION_BUNDLE_FORMAT = 'selfhelp/section-bundle';
export const SECTION_BUNDLE_VERSION = '3.0';

/**
 * One section of a section bundle: its properties (one value for everybody, the five settings condition, data_config,
 * css, css_mobile and debug among them; a structured property such as the options of a select is a list or an
 * object) and its texts (text key -> locale -> text; the text of an option is `<field>.<option value>`).
 */
export interface ISectionExportData {
    section_name?: string;
    style_name: string;
    properties?: Record<string, unknown>;
    texts?: Record<string, Record<string, string>>;
    children?: ISectionExportData[];
}

/** A section bundle: the envelope every export writes and every import checks before it reads anything. */
export interface ISectionBundle {
    format: typeof SECTION_BUNDLE_FORMAT;
    version: typeof SECTION_BUNDLE_VERSION;
    exported_at?: string | null;
    core_version?: string | null;
    sections: ISectionExportData[];
}

export interface IPageSectionsExportResponse {
    sectionsData: ISectionBundle;
}

export interface ISectionExportResponse {
    sectionsData: ISectionBundle;
}

export type IImportSectionsRequest = ISectionBundle & {
    position?: number;
};

export interface IImportValidationError {
    path: string;
    type: string;
    detail: string;
}

export interface IImportSectionsResponse {
    sections?: ISectionExportData[];
    imported_count?: number;
    [key: string]: unknown;
}

/**
 * Export all sections from a page
 */
export async function exportPageSections(pageId: number): Promise<IBaseApiResponse<IPageSectionsExportResponse>> {
    const response = await permissionAwareApiClient.get<IBaseApiResponse<IPageSectionsExportResponse>>(
        API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_EXPORT_PAGE,
        pageId
    );
    return response.data;
}

/**
 * Export a specific section
 */
export async function exportSection(pageId: number, sectionId: number): Promise<IBaseApiResponse<ISectionExportResponse>> {
    const response = await permissionAwareApiClient.get<IBaseApiResponse<ISectionExportResponse>>(
        API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_EXPORT_SECTION,
        pageId,
        sectionId
    );
    return response.data;
}

/**
 * Import sections to a page with optional position
 */
export async function importSectionsToPage(
    pageId: number, 
    bundle: ISectionBundle,
    position?: number
): Promise<IBaseApiResponse<IImportSectionsResponse>> {
    const requestBody: IImportSectionsRequest = {
        ...bundle,
        ...(position !== undefined && { position })
    };
    
    // permissionAwareApiClient.post signature: (endpointConfig, data, ...routeParams)
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IImportSectionsResponse>>(
        API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_IMPORT_TO_PAGE,
        requestBody,
        pageId
    );
    return response.data;
}

/**
 * Import sections to a parent section with optional position
 */
export async function importSectionsToSection(
    pageId: number, 
    parentSectionId: number, 
    bundle: ISectionBundle,
    position?: number
): Promise<IBaseApiResponse<IImportSectionsResponse>> {
    const requestBody: IImportSectionsRequest = {
        ...bundle,
        ...(position !== undefined && { position })
    };

    // permissionAwareApiClient.post signature: (endpointConfig, data, ...routeParams)
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IImportSectionsResponse>>(
        API_CONFIG.ENDPOINTS.ADMIN_SECTIONS_IMPORT_TO_SECTION,
        requestBody,
        pageId,
        parentSectionId
    );
    return response.data;
}

/**
 * Fetch the static AI section-generation prompt template as raw markdown text.
 * Used by the `Copy AI prompt` button in the import UI.
 */
export async function fetchAiSectionPromptTemplate(): Promise<string> {
    const textResponseConfig: AxiosRequestConfig = {
        headers: { Accept: 'text/markdown' },
        responseType: 'text',
        transformResponse: [(raw: string): string => raw],
    };

    const response = await permissionAwareApiClient.get<string>(
        API_CONFIG.ENDPOINTS.ADMIN_AI_SECTION_PROMPT_TEMPLATE,
        textResponseConfig
    );
    return response.data;
}
