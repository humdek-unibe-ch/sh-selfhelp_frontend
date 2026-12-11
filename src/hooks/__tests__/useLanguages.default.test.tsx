/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * D261: the default language is the row the server marks `isDefault`, never the first row of `/languages`.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { type ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from '../../test-utils/renderWithProviders';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('../../api/base.api', () => ({
    permissionAwareApiClient: { get },
}));

vi.mock('../useAuth', () => ({
    useAuth: () => ({ isAuthenticated: false }),
}));

import { usePublicLanguages } from '../useLanguages';

function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={createTestQueryClient()}>{children}</QueryClientProvider>;
}

function answer(rows: object[]) {
    get.mockResolvedValue({ data: { data: rows } });
}

describe('usePublicLanguages().defaultLanguage', () => {
    beforeEach(() => {
        get.mockReset();
    });

    it('is the row marked isDefault, wherever it is in the list', async () => {
        answer([
            { id: 1, locale: 'de-CH', language: 'Deutsch (Schweiz)', csvSeparator: ';', isDefault: false },
            { id: 2, locale: 'en-GB', language: 'English (GB)', csvSeparator: ',', isDefault: true },
        ]);

        const { result } = renderHook(() => usePublicLanguages(), { wrapper });

        await waitFor(() => expect(result.current.languages).toHaveLength(2));
        expect(result.current.defaultLanguage?.id).toBe(2);
    });

    it('falls back to the first row when no row carries the flag', async () => {
        answer([
            { id: 1, locale: 'de-CH', language: 'Deutsch (Schweiz)', csvSeparator: ';' },
            { id: 2, locale: 'en-GB', language: 'English (GB)', csvSeparator: ',' },
        ]);

        const { result } = renderHook(() => usePublicLanguages(), { wrapper });

        await waitFor(() => expect(result.current.languages).toHaveLength(2));
        expect(result.current.defaultLanguage?.id).toBe(1);
    });
});
