/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Which list screens have their count tiles folded away, per browser (like the column choices). */
interface IStatusTilesState {
    hidden: Record<string, boolean>;
    toggle: (screenId: string) => void;
}

const useStatusTilesStore = create<IStatusTilesState>()(
    persist(
        (set) => ({
            hidden: {},
            toggle: (screenId) => set((state) => ({ hidden: { ...state.hidden, [screenId]: !state.hidden[screenId] } })),
        }),
        // Read after mount (see the hook) so the server render and the first client render agree.
        { name: 'admin-status-tiles', skipHydration: true },
    ),
);

/** Whether a screen shows its count tiles (shown by default) and the toggle the header count uses. */
export function useStatusTilesOpen(screenId: string): { opened: boolean; toggle: () => void } {
    const opened = !useStatusTilesStore((state) => state.hidden[screenId]);
    const toggleScreen = useStatusTilesStore((state) => state.toggle);

    useEffect(() => {
        void useStatusTilesStore.persist.rehydrate();
    }, []);

    return { opened, toggle: () => toggleScreen(screenId) };
}
