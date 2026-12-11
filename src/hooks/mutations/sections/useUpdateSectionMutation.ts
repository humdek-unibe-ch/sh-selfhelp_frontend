/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconX } from '@tabler/icons-react';
import { AdminSectionApi } from '../../../api/admin/section.api';
import { REACT_QUERY_CONFIG } from '../../../config/react-query.config';
import { type IUpdateSectionMutationVariables } from '../../../types/requests/admin/update-section.types';
import { type IReusedOptionValues } from '../../../types/responses/admin/admin.types';

/**
 * The notice for option values a save added that records of the input already hold (item identity: a value names
 * one answer for as long as it exists, so the old answers with this code now read as the new option).
 */
export function reusedValuesMessage(reused: IReusedOptionValues[]): string {
    return reused
        .map((entry) => `${entry.field}: ${entry.values.map((value) => `"${value}"`).join(', ')}`)
        .join('; ');
}

interface IUpdateSectionMutationOptions {
    showNotifications?: boolean;
    pageId?: number;
    onSuccess?: () => void;
    onError?: (error: Error) => void;
}

export function useUpdateSectionMutation({
    showNotifications = true,
    pageId,
    onSuccess,
    onError
}: IUpdateSectionMutationOptions = {}) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ 
            pageId: mutationPageId, 
            sectionId, 
            sectionData 
        }: IUpdateSectionMutationVariables) => {

            const result = await AdminSectionApi.updateSection(mutationPageId, sectionId, sectionData);
            
            return result;
        },
        onSuccess: (data, variables) => {
            // Invalidate relevant queries to refresh data with consistent query keys.
            // UNPUBLISHED_CHANGES refreshes the publish-state reader so the
            // "Publish Changes" button reflects the edited section immediately.
            const sectionsPageId = pageId || variables.pageId;

            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_SECTIONS(sectionsPageId) });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.UNPUBLISHED_CHANGES(sectionsPageId) });

            // A section save can change `data_config` (the data columns/variables
            // the `{{ }}` picker offers). Prefix-invalidate the whole
            // interpolation catalog (every context/id) so the picker reflects the
            // new variables immediately — no full page reload (issue #56 v2).
            void queryClient.invalidateQueries({ queryKey: ['admin', 'interpolation', 'variables'] });

            const reused = data?.reused_values ?? [];
            if (showNotifications && reused.length > 0) {
                notifications.show({
                    title: 'Option values already in use',
                    message: `Records already hold answers with the code you added (${reusedValuesMessage(reused)}). Those answers now read as the new option.`,
                    color: 'yellow',
                    autoClose: false,
                });
            }

            if (showNotifications) {
                notifications.show({
                    title: 'Section Updated',
                    message: 'Section has been successfully updated',
                    color: 'green',
                    icon: React.createElement(IconCheck, { size: 16 }),
                    autoClose: 3000,
                });
            }

            onSuccess?.();
        },
        onError: (error: Error, _variables: IUpdateSectionMutationVariables) => {

            if (showNotifications) {
                notifications.show({
                    title: 'Update Failed',
                    message: error.message || 'Failed to update section. Please try again.',
                    color: 'red',
                    icon: React.createElement(IconX, { size: 16 }),
                    autoClose: 5000,
                });
            }

            onError?.(error);
        },
    });
} 