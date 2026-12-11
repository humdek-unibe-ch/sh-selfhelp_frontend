/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { OnChangeFn, VisibilityState } from '@tanstack/react-table';

/**
 * Which columns each admin list shows, per browser (like the collapsed sidebar). A first step: it moves to a
 * server-side user preference once the backend stores those.
 */
interface IAdminTableColumnsState {
    visibility: Record<string, VisibilityState>;
    setVisibility: (tableId: string, visibility: VisibilityState) => void;
}

const useAdminTableColumnsStore = create<IAdminTableColumnsState>()(
    persist(
        (set) => ({
            visibility: {},
            setVisibility: (tableId, visibility) =>
                set((state) => ({ visibility: { ...state.visibility, [tableId]: visibility } })),
        }),
        // Read after mount (see the hook) so the server render and the first client render agree.
        { name: 'admin-table-columns', skipHydration: true },
    ),
);

/**
 * Column visibility of one admin list, ready for `useReactTable({ state: { columnVisibility }, onColumnVisibilityChange })`.
 * `defaultHidden` are the columns a list starts without, so it opens on the few that matter; once the person picks
 * columns in the Columns menu, their choice is kept instead.
 */
export function useAdminColumnVisibility(tableId: string, defaultHidden: readonly string[] = []): {
    columnVisibility: VisibilityState;
    onColumnVisibilityChange: OnChangeFn<VisibilityState>;
    /** For `initialState.columnVisibility`, so `table.resetColumnVisibility()` goes back to the list's defaults. */
    defaultColumnVisibility: VisibilityState;
} {
    const stored = useAdminTableColumnsStore((state) => state.visibility[tableId]);
    const defaultKey = defaultHidden.join(',');
    const defaults = useMemo<VisibilityState>(
        () => Object.fromEntries(defaultKey.split(',').filter(Boolean).map((id) => [id, false])),
        [defaultKey],
    );
    const columnVisibility = stored ?? defaults;
    const setVisibility = useAdminTableColumnsStore((state) => state.setVisibility);

    useEffect(() => {
        void useAdminTableColumnsStore.persist.rehydrate();
    }, []);

    const onColumnVisibilityChange: OnChangeFn<VisibilityState> = (updater) => {
        const current = useAdminTableColumnsStore.getState().visibility[tableId] ?? defaults;
        setVisibility(tableId, typeof updater === 'function' ? updater(current) : updater);
    };

    return { columnVisibility, onColumnVisibilityChange, defaultColumnVisibility: defaults };
}
