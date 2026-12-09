/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { AdminRegistrationCodesApi } from '../api/admin/registration-codes.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import type { IGenerateRegistrationCodesRequest } from '../types/requests/admin/registration-codes.types';
import type { IRegistrationCodesListParams } from '../types/responses/admin/registration-codes.types';
import { getApiErrorText } from '../utils/mutation-error-handler';

const QUERY_KEYS = {
    all: ['registration-codes'] as const,
    list: (params: IRegistrationCodesListParams) => ['registration-codes', 'list', params] as const,
    stats: () => ['registration-codes', 'stats'] as const,
};

export function useRegistrationCodes(params: IRegistrationCodesListParams = {}) {
    return useQuery({
        queryKey: QUERY_KEYS.list(params),
        queryFn: () => AdminRegistrationCodesApi.getAll(params),
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
        // A filter or page change keeps the current rows on screen until the new ones arrive (DESIGN.md Loading).
        placeholderData: keepPreviousData,
    });
}

/**
 * Fetch the registration-code counts for the stat tiles.
 *
 * Intentionally takes no params: the backend scopes them to the codes the
 * caller can see, and they describe that whole visible set rather than the
 * filtered result, so they must not refetch as filters change.
 */
export function useRegistrationCodesStats() {
    return useQuery({
        queryKey: QUERY_KEYS.stats(),
        queryFn: () => AdminRegistrationCodesApi.getStats(),
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
    });
}


export function useExportRegistrationCodes() {
    return useMutation({
        mutationFn: (params: Parameters<typeof AdminRegistrationCodesApi.exportCsv>[0]) =>
            AdminRegistrationCodesApi.exportCsv(params),
        onError: (error: unknown) => {
            notifications.show({
                title: 'Export Failed',
                message: getApiErrorText(error) || 'Failed to export registration codes',
                color: 'red',
            });
        },
    });
}

export function useGenerateRegistrationCodes() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: IGenerateRegistrationCodesRequest) => AdminRegistrationCodesApi.generate(data),
        onSuccess: (result) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.all });
            notifications.show({
                title: 'Success',
                message: `${result.codes.length} registration code${result.codes.length !== 1 ? 's' : ''} generated successfully`,
                color: 'green',
            });
        },
        onError: (error: unknown) => {
            notifications.show({
                title: 'Error',
                message: (error as { response?: { data?: { error?: string } } })?.response?.data?.error || getApiErrorText(error) || 'Failed to generate registration codes',
                color: 'red',
            });
        },
    });
}
