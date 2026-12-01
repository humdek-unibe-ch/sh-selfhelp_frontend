/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from '../../test-utils/renderWithProviders';

const hoisted = vi.hoisted(() => ({
    restorePage: vi.fn(),
    show: vi.fn(),
}));

vi.mock('../../api/admin/restore.api', () => ({
    AdminRestoreApi: { page: (...args: unknown[]) => hoisted.restorePage(...args) },
}));

vi.mock('@mantine/notifications', () => ({
    notifications: { show: (...args: unknown[]) => hoisted.show(...args) },
}));

import { useRestorePage } from '../usePageRestore';

function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={createTestQueryClient()}>{children}</QueryClientProvider>;
}

describe('useRestorePage', () => {
    beforeEach(() => {
        hoisted.restorePage.mockReset();
        hoisted.show.mockReset();
    });

    it('shows name_taken when a live page holds the keyword', async () => {
        hoisted.restorePage.mockRejectedValue({
            response: {
                status: 409,
                data: {
                    error: 'name_taken',
                    data: { code: 'name_taken', kind: 'page', name: 'about' },
                },
            },
        });

        const { result } = renderHook(() => useRestorePage(), { wrapper });

        await act(async () => {
            try {
                await result.current.mutateAsync({ pageId: 2, keyword: 'old-about' });
            } catch {
                /* expected */
            }
        });

        const last = hoisted.show.mock.calls.at(-1)?.[0] as { message: string };
        expect(last.message).toContain('A live page "about" already exists');
    });
});