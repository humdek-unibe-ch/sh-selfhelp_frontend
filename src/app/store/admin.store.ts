/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { type IAdminPage } from '../../types/responses/admin/admin.types';

/**
 * Admin store — holds only *navigation UI state*, not page content.
 *
 * Previously we stored the full `IAdminPage` object here; because the admin
 * pages tree comes from React Query and is re-derived on every refetch,
 * every consumer of `useSelectedPage()` re-rendered whenever any field on
 * any page changed. We now store only the selected *keyword* (a string) and
 * let consumers look up the actual page via `useSelectedAdminPage(keyword)`
 * which subscribes with a `select` to that one row only.
 */
export interface AdminState {
    selectedKeyword: string | null;
    expandedPageIds: Set<number>;
    /** "Show deleted" for the page tree: people with the page delete right see marked pages (C3). Not persisted. */
    showDeletedPages: boolean;
    setShowDeletedPages: (value: boolean) => void;
    setSelectedKeyword: (keyword: string | null) => void;
    setExpandedPageIds: (pageIds: Set<number>) => void;
    togglePageExpanded: (pageId: number) => void;
    expandPagePath: (page: IAdminPage, allPages: IAdminPage[]) => void;
}

export const useAdminStore = create<AdminState>()(
    persist(
        (set, get) => ({
            selectedKeyword: null,
            expandedPageIds: new Set<number>(),
            showDeletedPages: false,

            setShowDeletedPages: (value: boolean) => {
                set({ showDeletedPages: value });
            },

            setSelectedKeyword: (keyword: string | null) => {
                set({ selectedKeyword: keyword });
            },

            setExpandedPageIds: (pageIds: Set<number>) => {
                set({ expandedPageIds: pageIds });
            },

            togglePageExpanded: (pageId: number) => {
                const { expandedPageIds } = get();
                const newSet = new Set(expandedPageIds);
                if (newSet.has(pageId)) {
                    newSet.delete(pageId);
                } else {
                    newSet.add(pageId);
                }
                set({ expandedPageIds: newSet });
            },

            expandPagePath: (page: IAdminPage, allPages: IAdminPage[]) => {
                const { expandedPageIds } = get();
                const newSet = new Set(expandedPageIds);

                const pathToExpand: number[] = [];
                let currentPage = page;

                while (currentPage.id_parent_page !== null) {
                    const parentPage = allPages.find((p) => p.id_pages === currentPage.id_parent_page);
                    if (parentPage) {
                        pathToExpand.push(parentPage.id_pages);
                        currentPage = parentPage;
                    } else {
                        break;
                    }
                }

                pathToExpand.forEach((pageId) => newSet.add(pageId));

                if (pathToExpand.length > 0) {
                    set({ expandedPageIds: newSet });
                }
            },
        }),
        {
            name: 'admin-store',
            partialize: (state) => ({ expandedPageIds: Array.from(state.expandedPageIds) }),
            merge: (persistedState: unknown, currentState) => ({
                ...currentState,
                expandedPageIds: new Set(
                    (persistedState as { expandedPageIds?: number[] })?.expandedPageIds || []
                ),
            }),
        }
    )
);

export const useSelectedKeyword = (): string | null =>
    useAdminStore((state) => state.selectedKeyword);

export const useSetSelectedKeyword = () =>
    useAdminStore((state) => state.setSelectedKeyword);

export const useExpandedPageIds = (): Set<number> =>
    useAdminStore((state) => state.expandedPageIds);

export const useShowDeletedPages = (): boolean =>
    useAdminStore((state) => state.showDeletedPages);

export const useSetShowDeletedPages = () =>
    useAdminStore((state) => state.setShowDeletedPages);

export const useTogglePageExpanded = () =>
    useAdminStore((state) => state.togglePageExpanded);

export const useExpandPagePath = () =>
    useAdminStore((state) => state.expandPagePath);
