/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { TRevisionHistoryKind } from '../types/common/revision-history.types';

/** The kinds that are one record and have no id in their history route. */
const SINGLE_RECORD_KINDS: ReadonlySet<TRevisionHistoryKind> = new Set(['navigation_settings', 'global_values', 'system_texts']);

/** Whether the kind is one record (its history route takes no id). */
export function isSingleRecordHistoryKind(kind: TRevisionHistoryKind): boolean {
    return SINGLE_RECORD_KINDS.has(kind);
}

/** Whether `id` names an item of the kind: a positive id, a menu key, or nothing for a one-record kind. */
export function isHistoryItemId(kind: TRevisionHistoryKind, id: number | string | null): boolean {
    if (SINGLE_RECORD_KINDS.has(kind)) return true;
    if (typeof id === 'string') return id !== '';
    return id !== null && id > 0;
}
