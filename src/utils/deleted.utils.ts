/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IMarkableDeleted, TDeletedFilter } from '../types/common/deleted.types';

/** True when a list row is marked deleted (C3). */
export function isMarkedDeleted(row: IMarkableDeleted | null | undefined): boolean {
    return typeof row?.deleted_at === 'string' && row.deleted_at !== '';
}

/**
 * The `deleted` query value of a "Show deleted" switch: `include` while it is on, none while it is
 * off (the server's default is the live items only). The switch is drawn for holders of the delete
 * right only, because the server answers `403` to anyone else.
 */
export function deletedFilterFor(showDeleted: boolean): TDeletedFilter | undefined {
    return showDeleted ? 'include' : undefined;
}
