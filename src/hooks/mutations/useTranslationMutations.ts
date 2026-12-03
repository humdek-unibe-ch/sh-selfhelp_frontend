/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Mutations for the translation workbench (C5 save, C11 export, C12 import).
 *
 * @module hooks/mutations/useTranslationMutations
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    AdminTranslationsApi,
    type ITranslationExportQuery,
} from '../../api/admin/translations.api';
import { REACT_QUERY_CONFIG } from '../../config/react-query.config';
import { downloadBlobFile } from '../../utils/export-import.utils';
import type {
    ITranslationSaveRequest,
    ITranslationSaveResponse,
    TQueuedJobsChoice,
} from '../../shared';

async function invalidateTranslationCaches(queryClient: ReturnType<typeof useQueryClient>) {
    await Promise.all([
        queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.TRANSLATIONS_ALL }),
        queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_PAGES }),
        queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ACTIONS_ALL }),
        queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_NAVIGATION_ALL }),
        queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_DATA_ALL }),
    ]);
}

export function useSaveTranslationEntriesMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (body: ITranslationSaveRequest) => AdminTranslationsApi.saveEntries(body),
        onSuccess: async (data: ITranslationSaveResponse) => {
            if (data.saved > 0 || data.unchanged > 0) {
                await invalidateTranslationCaches(queryClient);
            }
        },
    });
}

export function useExportTranslationsMutation() {
    return useMutation({
        mutationFn: async (query: ITranslationExportQuery) => {
            const { blob, filename } = await AdminTranslationsApi.exportFile(query);
            const fallback =
                query.format === 'csv'
                    ? `translations-export.csv`
                    : `translations-export.xlf`;
            downloadBlobFile(blob, filename ?? fallback);
            return { filename: filename ?? fallback };
        },
    });
}

export function useTranslationImportPreviewMutation() {
    return useMutation({
        mutationFn: (file: File) => AdminTranslationsApi.importPreview(file),
    });
}

export function useTranslationImportApplyMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            file,
            accept,
            queuedJobs,
        }: {
            file: File;
            accept: string[];
            queuedJobs?: TQueuedJobsChoice;
        }) => AdminTranslationsApi.importApply(file, accept, queuedJobs),
        onSuccess: async (data: ITranslationSaveResponse) => {
            if (data.saved > 0 || data.unchanged > 0) {
                await invalidateTranslationCaches(queryClient);
            }
        },
    });
}
