/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Mark-deleted lists (contract C3).
 *
 * An admin list leaves out what is marked deleted. A caller who holds the delete right of the kind
 * may ask for `?deleted=only` (just the marked items) or `?deleted=include` (live and marked
 * together); everyone else gets `403`. A marked row carries `deleted_at`.
 */
export type TDeletedFilter = 'only' | 'include';

/** A list row that may be marked deleted. `deleted_at` is set only on a row the list was asked to include. */
export interface IMarkableDeleted {
    deleted_at?: string | null;
}
