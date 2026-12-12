/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const STORAGE_KEY = 'admin-status-tiles-opened';

/** A new module instance, as after a reload: the store reads what the browser kept. */
async function freshHook() {
    vi.resetModules();
    const { useStatusTilesOpen } = await import('../statusTiles.store');
    return useStatusTilesOpen;
}

describe('count tiles of a list screen', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('start folded on a screen the person never opened', async () => {
        const useStatusTilesOpen = await freshHook();
        const { result } = renderHook(() => useStatusTilesOpen('users'));
        expect(result.current.opened).toBe(false);
    });

    it('stay open after a reload once opened, for that screen only', async () => {
        let useStatusTilesOpen = await freshHook();
        const users = renderHook(() => useStatusTilesOpen('users'));
        act(() => users.result.current.toggle());
        expect(users.result.current.opened).toBe(true);
        expect(localStorage.getItem(STORAGE_KEY)).toContain('"users":true');

        useStatusTilesOpen = await freshHook();
        const reloaded = renderHook(() => useStatusTilesOpen('users'));
        await waitFor(() => expect(reloaded.result.current.opened).toBe(true));
        expect(renderHook(() => useStatusTilesOpen('scheduled-jobs')).result.current.opened).toBe(false);
    });
});
