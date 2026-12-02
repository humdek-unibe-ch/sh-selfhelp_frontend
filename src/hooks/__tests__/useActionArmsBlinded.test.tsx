/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { createTestQueryClient } from '../../test-utils/renderWithProviders';

const hoisted = vi.hoisted(() => ({
    getActionById: vi.fn(),
    armsRead: false,
}));

vi.mock('../../api/admin/action.api', () => ({
    AdminActionApi: { getActionById: (...args: unknown[]) => hoisted.getActionById(...args) },
}));

vi.mock('../useUserData', () => ({
    useAuthUser: () => ({
        permissionChecker: {
            hasPermission: (permission: string) => permission === 'admin.action.arms.read' && hoisted.armsRead,
        },
    }),
}));

import { ACTION_QUERY_KEYS, useActionArmsBlinded } from '../useActions';

const ARMS_HIDDEN = { response: { status: 403, data: { error: 'arms_hidden', data: { code: 'arms_hidden' } } } };

describe('useActionArmsBlinded (C10, C19)', () => {
    let client: QueryClient;

    function wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    }

    beforeEach(() => {
        client = createTestQueryClient();
        hoisted.getActionById.mockReset();
        hoisted.armsRead = false;
    });

    it('is blinded when the detail of the action answers 403 arms_hidden', async () => {
        hoisted.getActionById.mockRejectedValue(ARMS_HIDDEN);
        const { result } = renderHook(() => useActionArmsBlinded(7), { wrapper });
        expect(result.current).toBe(false); // not blinded until the answer is known
        await waitFor(() => expect(result.current).toBe(true));
        expect(hoisted.getActionById).toHaveBeenCalledWith(7);
    });

    it('is not blinded when the detail opens (the action is not randomized)', async () => {
        hoisted.getActionById.mockResolvedValue({ id: 7, name: 'Plain action' });
        const { result } = renderHook(() => useActionArmsBlinded(7), { wrapper });
        await waitFor(() => expect(hoisted.getActionById).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(client.getQueryState(ACTION_QUERY_KEYS.detail(7))?.status).toBe('success'));
        expect(result.current).toBe(false);
    });

    it('is not blinded by another refusal, or by an error that is not arms_hidden', async () => {
        hoisted.getActionById.mockRejectedValue({ response: { status: 403, data: { error: 'Forbidden' } } });
        const { result } = renderHook(() => useActionArmsBlinded(7), { wrapper });
        await waitFor(() => expect(client.getQueryState(ACTION_QUERY_KEYS.detail(7))?.status).toBe('error'));
        expect(result.current).toBe(false);
    });

    it('never asks when the caller holds admin.action.arms.read', async () => {
        hoisted.armsRead = true;
        const { result } = renderHook(() => useActionArmsBlinded(7), { wrapper });
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(result.current).toBe(false);
        expect(hoisted.getActionById).not.toHaveBeenCalled();
    });

    it('does not ask while it is disabled (the dialog is closed)', async () => {
        const { result } = renderHook(() => useActionArmsBlinded(7, { enabled: false }), { wrapper });
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(result.current).toBe(false);
        expect(hoisted.getActionById).not.toHaveBeenCalled();
    });
});
