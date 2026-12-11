/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/**
 * Opens the filter cards of these list screens, as for a person who opened them before (the cards start folded).
 * Call before rendering, e.g. in `beforeEach`, so a test can use the filter fields.
 */
export function openFilterCards(...screenIds: string[]): void {
    const opened = Object.fromEntries(screenIds.map((id) => [id, true]));
    localStorage.setItem('admin-filter-card-opened', JSON.stringify({ state: { opened }, version: 0 }));
}
