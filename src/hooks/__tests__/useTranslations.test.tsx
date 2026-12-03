/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { getSummary, getEntries, getUnpublished } = vi.hoisted(() => ({
    getSummary: vi.fn(),
    getEntries: vi.fn(),
    getUnpublished: vi.fn(),
}));

vi.mock('../../api/admin/translations.api', () => ({
    AdminTranslationsApi: { getSummary, getEntries, getUnpublished },
}));

import { useTranslationEntries, useTranslationSummary, useTranslationUnpublished } from '../useTranslations';
import { REACT_QUERY_CONFIG } from '../../config/react-query.config';

/**
 * A text edited in the page editor (or the action, menu or record editor) while
 * the Translations screen is closed sends no invalidation to these reads. With
 * the app default `refetchOnMount: false` the screen then showed the list from
 * its last visit, so a text that had just become missing was not listed until a
 * full reload. Each read must refetch when the screen opens again.
 */
interface IReader {
    name: string;
    api: Mock;
    value: unknown;
    useReader: () => { isSuccess: boolean; fetchStatus: 'fetching' | 'paused' | 'idle' };
}

const READERS: IReader[] = [
    {
        name: 'useTranslationSummary',
        api: getSummary,
        value: { default_language_id: 2, languages: [] },
        useReader: () => useTranslationSummary(),
    },
    {
        name: 'useTranslationEntries',
        api: getEntries,
        value: { language_id: 3, source_language_id: 2, total: 0, page: 1, per_page: 25, entries: [] },
        useReader: () => useTranslationEntries({ language_id: 3, status: 'missing' }),
    },
    {
        name: 'useTranslationUnpublished',
        api: getUnpublished,
        value: { pages: [] },
        useReader: () => useTranslationUnpublished(),
    },
];

function appQueryClient(): QueryClient {
    return new QueryClient({ defaultOptions: REACT_QUERY_CONFIG.DEFAULT_OPTIONS });
}

function wrapper(queryClient: QueryClient) {
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    };
}

afterEach(() => {
    for (const reader of READERS) {
        reader.api.mockReset();
    }
});

describe.each(READERS)('$name', (reader) => {
    it('refetches when the screen opens again after an edit elsewhere, without any invalidation', async () => {
        reader.api.mockResolvedValue(reader.value);
        const queryClient = appQueryClient();

        const first = renderHook(() => reader.useReader(), { wrapper: wrapper(queryClient) });
        await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
        expect(reader.api).toHaveBeenCalledTimes(1);
        first.unmount();

        // The person edits a text in the page editor: nothing here is invalidated.
        const second = renderHook(() => reader.useReader(), { wrapper: wrapper(queryClient) });

        expect(second.result.current.fetchStatus).toBe('fetching');
        await waitFor(() => expect(reader.api).toHaveBeenCalledTimes(2));
        queryClient.clear();
    });
});
