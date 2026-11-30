/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from '../../../test-utils/renderWithProviders';

const hoisted = vi.hoisted(() => ({ show: vi.fn() }));

vi.mock('@mantine/notifications', () => ({
    notifications: { show: (...args: unknown[]) => hoisted.show(...args) },
}));

import { useRestoreMutation } from '../useRestoreMutation';

function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={createTestQueryClient()}>{children}</QueryClientProvider>;
}

describe('useRestoreMutation', () => {
    beforeEach(() => {
        hoisted.show.mockReset();
    });

    it('names the kind in lower case inside the sentence ("data table")', async () => {
        const { result } = renderHook(
            () => useRestoreMutation<number>({ kindLabel: 'Data table', restore: async () => undefined, invalidate: [] }),
            { wrapper },
        );

        await act(async () => {
            await result.current.mutateAsync(1);
        });

        expect(hoisted.show).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'Data table restored', message: 'The data table is back in the list.' }),
        );
    });

    it('keeps an acronym as written ("CMS app")', async () => {
        const { result } = renderHook(
            () => useRestoreMutation<number>({ kindLabel: 'CMS app', restore: async () => undefined, invalidate: [] }),
            { wrapper },
        );

        await act(async () => {
            await result.current.mutateAsync(1);
        });

        expect(hoisted.show).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'CMS app restored', message: 'The CMS app is back in the list.' }),
        );
    });

    it('names the item when the caller has its name', async () => {
        const { result } = renderHook(
            () =>
                useRestoreMutation<string>({
                    kindLabel: 'Group',
                    restore: async () => undefined,
                    invalidate: [],
                    itemLabel: (name) => name,
                }),
            { wrapper },
        );

        await act(async () => {
            await result.current.mutateAsync('team');
        });

        expect(hoisted.show).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'Group restored', message: '"team" is back in the list.' }),
        );
    });

    it('says why a restore failed with the sentence of the server code', async () => {
        const { result } = renderHook(
            () =>
                useRestoreMutation<number>({
                    kindLabel: 'CMS app',
                    restore: async () => {
                        throw {
                            response: {
                                status: 409,
                                data: {
                                    error: 'name_taken',
                                    data: { code: 'name_taken', kind: 'cms app', name: 'Diary' },
                                },
                            },
                        };
                    },
                    invalidate: [],
                }),
            { wrapper },
        );

        await act(async () => {
            try {
                await result.current.mutateAsync(1);
            } catch {
                /* expected */
            }
        });

        const last = hoisted.show.mock.calls.at(-1)?.[0] as { title: string; message: string };
        expect(last.title).toBe('Could not restore the CMS app');
        expect(last.message).toBe('A live cms app "Diary" already exists. Rename or delete it first, then restore this one.');
    });
});
