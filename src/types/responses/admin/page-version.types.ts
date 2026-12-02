/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Page Versioning Response Types
 * Type definitions for page versioning and publishing responses
 */

/**
 * Page version entity
 */
export interface IPageVersion {
    id: number;
    id_pages: number;
    version_number: number;
    version_name: string | null;
    page_json?: unknown; // Complete page JSON structure
    created_by: number | { id: number; name: string } | null;
    created_at: string;
    published_at: string | null;
    metadata: {
        description?: string;
        tags?: string[];
        [key: string]: unknown;
    } | null;
    is_published?: boolean;
}

/**
 * Version history response
 */
export interface IVersionHistoryResponse {
    versions: IPageVersion[];
    total: number;
    current_published_version_id: number | null;
}

/** A style field as the section inspector names it; part of a comparison with `include_page_json`. */
export interface IPageFieldInfo {
    title: string | null;
    type: string | null;
    /** True for a content field (one value per language). */
    translatable: boolean;
}

/** Style name => field name => info. */
export type TPageFieldInfo = Record<string, Record<string, IPageFieldInfo>>;

/**
 * Version comparison response. Two versions come as `version1`/`version2`;
 * the draft comparison returns `published_version` (older) and `draft` (newer).
 * `page_json` and `field_info` are only there with `include_page_json`.
 */
export interface IVersionComparisonResponse {
    version1?: IPageVersion;
    version2?: IPageVersion;
    published_version?: { id: number; version_number: number; page_json?: unknown };
    draft?: { id_pages: number; page_json?: unknown };
    field_info?: TPageFieldInfo;
    diff: string | Record<string, unknown>; // String for unified/side_by_side, object for json_patch/summary
    format: 'unified' | 'side_by_side' | 'json_patch' | 'summary';
}

/**
 * Publish/unpublish response
 */
export interface IPublishResponse {
    version: IPageVersion;
    message: string;
}

/**
 * Unpublished changes status response
 */
export interface IUnpublishedChangesResponse {
    page_id: number;
    has_unpublished_changes: boolean;
    current_published_version_id: number | null;
    current_published_version_number: number | null;
}

/**
 * Restore from version response
 */
export interface IRestoreFromVersionResponse {
    success: boolean;
    data: {
        message: string;
        page_id: number;
        version_restored_from: {
            id: number;
            version_number: number;
            version_name: string | null;
            published_at: string;
        };
        sections_restored: number;
        imported_sections: Array<{
            id: number;
            name: string;
            position: number;
        }>;
    };
}

