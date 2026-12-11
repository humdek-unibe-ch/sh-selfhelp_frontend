/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { type ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type IUpdateSectionRequest } from '../../../../types/requests/admin/update-section.types';

/**
 * Regression for issue #56 v2: a section save can change its `data_config` (the
 * data columns/variables the `{{ }}` picker offers), so the section-update
 * mutation MUST prefix-invalidate the interpolation catalog on success. Without
 * this the picker only refreshed after a full page reload — the exact bug
 * reported. The catalog key prefix is `['admin','interpolation','variables']`
 * (every context/id), matching `REACT_QUERY_CONFIG.QUERY_KEYS.INTERPOLATION_VARIABLES`.
 */
const { updateSection, showNotification } = vi.hoisted(() => ({ updateSection: vi.fn(), showNotification: vi.fn() }));

vi.mock('../../../../api/admin/section.api', () => ({
    AdminSectionApi: { updateSection },
}));
vi.mock('@mantine/notifications', () => ({
    notifications: { show: showNotification },
}));

import { reusedValuesMessage, useUpdateSectionMutation } from '../useUpdateSectionMutation';

// data_config is a property of the section like the others: a save names it by field id
const SECTION_DATA: IUpdateSectionRequest = {
    contentFields: [],
    propertyFields: [{ fieldId: 8, value: '[{"scope":"qa","table":"qa_form"}]' }],
};

describe('useUpdateSectionMutation — interpolation cache invalidation', () => {
    beforeEach(() => {
        updateSection.mockReset();
        showNotification.mockReset();
    });

    it('prefix-invalidates the interpolation variable catalog after a section save', async () => {
        updateSection.mockResolvedValueOnce({ id: 230 });

        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        function wrapper({ children }: { children: ReactNode }) {
            return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
        }

        const { result } = renderHook(
            () => useUpdateSectionMutation({ showNotifications: false }),
            { wrapper },
        );

        result.current.mutate({ pageId: 7, sectionId: 230, sectionData: SECTION_DATA });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(invalidateSpy).toHaveBeenCalledWith({
            queryKey: ['admin', 'interpolation', 'variables'],
        });
    });
});

describe('useUpdateSectionMutation — option values that records already hold', () => {
    beforeEach(() => {
        updateSection.mockReset();
        showNotification.mockReset();
    });

    function renderMutation() {
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        function wrapper({ children }: { children: ReactNode }) {
            return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
        }
        return renderHook(() => useUpdateSectionMutation({ showNotifications: true }), { wrapper });
    }

    it('warns about an added option value that records already hold', async () => {
        updateSection.mockResolvedValueOnce({
            section: { id: 230 },
            fields: [],
            reused_values: [{ field: 'options', values: ['b', 'c'] }],
        });

        const { result } = renderMutation();
        result.current.mutate({ pageId: 7, sectionId: 230, sectionData: SECTION_DATA });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        const titles = showNotification.mock.calls.map(([notification]) => notification.title);
        expect(titles).toContain('Option values already in use');
        expect(titles).toContain('Section Updated');
        const warning = showNotification.mock.calls
            .map(([notification]) => notification)
            .find((notification) => notification.title === 'Option values already in use');
        expect(warning.message).toContain('options: "b", "c"');
        expect(warning.color).toBe('yellow');
    });

    it('stays quiet when a save added no option value that records hold', async () => {
        updateSection.mockResolvedValueOnce({ section: { id: 230 }, fields: [] });

        const { result } = renderMutation();
        result.current.mutate({ pageId: 7, sectionId: 230, sectionData: SECTION_DATA });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        const titles = showNotification.mock.calls.map(([notification]) => notification.title);
        expect(titles).not.toContain('Option values already in use');
    });

    it('names every field with its values in the notice', () => {
        expect(reusedValuesMessage([
            { field: 'options', values: ['a'] },
            { field: 'radio_options', values: ['x', 'y'] },
        ])).toBe('options: "a"; radio_options: "x", "y"');
    });
});
