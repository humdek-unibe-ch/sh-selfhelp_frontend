/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Which list screens have their filter card opened, per browser (like the count tiles). Folded by default. */
interface IFilterCardState {
    opened: Record<string, boolean>;
    toggle: (screenId: string) => void;
}

const useFilterCardStore = create<IFilterCardState>()(
    persist(
        (set) => ({
            opened: {},
            toggle: (screenId) => set((state) => ({ opened: { ...state.opened, [screenId]: !state.opened[screenId] } })),
        }),
        // Read after mount (see the hook) so the server render and the first client render agree.
        { name: 'admin-filter-card-opened', skipHydration: true },
    ),
);

/** Whether a screen shows its filter card (folded by default) and the toggle its Filters button uses. */
export function useFilterCardOpen(screenId: string): { opened: boolean; toggle: () => void } {
    const opened = useFilterCardStore((state) => state.opened[screenId] ?? false);
    const toggleScreen = useFilterCardStore((state) => state.toggle);

    useEffect(() => {
        void useFilterCardStore.persist.rehydrate();
    }, []);

    return { opened, toggle: () => toggleScreen(screenId) };
}
