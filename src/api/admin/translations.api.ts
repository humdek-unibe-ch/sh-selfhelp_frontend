/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Translation workbench API (C3–C6, C11–C12).
 *
 * @module api/admin/translations.api
 */

import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type { IBaseApiResponse } from '../../types/responses/common/response-envelope.types';
import type {
    ITranslationEntriesQuery,
    ITranslationEntriesResponse,
    ITranslationImportPreview,
    ITranslationSaveRequest,
    ITranslationSaveResponse,
    ITranslationSummary,
    ITranslationUnpublishedResponse,
    TQueuedJobsChoice,
    TTranslationKind,
} from '../../shared';

/** Query of `GET /admin/translations/export` (C11). */
export interface ITranslationExportQuery {
    language_id: number;
    format: 'xliff' | 'csv';
    kind?: TTranslationKind;
    status?: 'missing' | 'all';
}

function filenameFromDisposition(disposition: unknown): string | null {
    if (typeof disposition !== 'string') {
        return null;
    }
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
    return match ? decodeURIComponent(match[1]) : null;
}

export const AdminTranslationsApi = {
    async getSummary(): Promise<ITranslationSummary> {
        const response = await permissionAwareApiClient.get<IBaseApiResponse<ITranslationSummary>>(
            API_CONFIG.ENDPOINTS.ADMIN_TRANSLATIONS_SUMMARY,
        );
        return response.data.data;
    },

    async getEntries(query: ITranslationEntriesQuery): Promise<ITranslationEntriesResponse> {
        const params: Record<string, string | number> = {
            language_id: query.language_id,
            page: query.page ?? 1,
            per_page: query.per_page ?? 25,
            status: query.status ?? 'missing',
        };
        if (query.kind) {
            params.kind = query.kind;
        }
        if (query.q && query.q.length >= 2) {
            params.q = query.q;
        }
        const response = await permissionAwareApiClient.get<IBaseApiResponse<ITranslationEntriesResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_TRANSLATIONS_ENTRIES_GET,
            { params },
        );
        return response.data.data;
    },

    async saveEntries(body: ITranslationSaveRequest): Promise<ITranslationSaveResponse> {
        const response = await permissionAwareApiClient.put<IBaseApiResponse<ITranslationSaveResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_TRANSLATIONS_ENTRIES_SAVE,
            body,
        );
        return response.data.data;
    },

    async getUnpublished(): Promise<ITranslationUnpublishedResponse> {
        const response = await permissionAwareApiClient.get<IBaseApiResponse<ITranslationUnpublishedResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_TRANSLATIONS_UNPUBLISHED,
        );
        return response.data.data;
    },

    /**
     * Download a translation file (C11). Binary response through the BFF proxy;
     * filename comes from `Content-Disposition`.
     */
    async exportFile(query: ITranslationExportQuery): Promise<{ blob: Blob; filename: string | null }> {
        const params: Record<string, string | number> = {
            language_id: query.language_id,
            format: query.format,
            status: query.status ?? 'missing',
        };
        if (query.kind) {
            params.kind = query.kind;
        }
        const response = await permissionAwareApiClient.get<Blob>(
            API_CONFIG.ENDPOINTS.ADMIN_TRANSLATIONS_EXPORT,
            { params, responseType: 'blob' },
        );
        return {
            blob: response.data,
            filename: filenameFromDisposition(response.headers['content-disposition']),
        };
    },

    /** Dry-run import (C12). Multipart field `file` only. */
    async importPreview(file: File): Promise<ITranslationImportPreview> {
        const formData = new FormData();
        formData.append('file', file);
        const response = await permissionAwareApiClient.post<IBaseApiResponse<ITranslationImportPreview>>(
            API_CONFIG.ENDPOINTS.ADMIN_TRANSLATIONS_IMPORT_PREVIEW,
            formData,
        );
        return response.data.data;
    },

    /**
     * Apply an import (C12). Same file again plus `accept` (JSON list of unit ids)
     * and optional `queued_jobs`.
     */
    async importApply(
        file: File,
        accept: string[],
        queuedJobs?: TQueuedJobsChoice,
    ): Promise<ITranslationSaveResponse> {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('accept', JSON.stringify(accept));
        if (queuedJobs) {
            formData.append('queued_jobs', queuedJobs);
        }
        const response = await permissionAwareApiClient.post<IBaseApiResponse<ITranslationSaveResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_TRANSLATIONS_IMPORT_APPLY,
            formData,
        );
        return response.data.data;
    },
};
