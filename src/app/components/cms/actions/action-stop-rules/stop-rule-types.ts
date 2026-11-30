/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IActionStopRule, TActionStopRuleKind } from '../../../../../types/requests/admin/actions.types';

/** The shapes of a stop rule are the request's own (one definition); the editor only words and edits them. */
export type { IActionStopRule, TActionStopRuleKind };

export const STOP_RULE_LABELS: Record<TActionStopRuleKind, string> = {
    form_finished: 'The participant finishes a form',
    group_left: 'The participant leaves a group',
    date: 'A date has passed',
};

export function emptyStopRule(kind: TActionStopRuleKind): IActionStopRule {
    return { kind };
}

const WALL_TIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/;

/** The text the date picker shows for the `at` of a "date" stop rule: its UTC wall time, not the browser's. */
export function stopRuleAtToPickerValue(at: string | undefined): string | null {
    const match = at ? WALL_TIME.exec(at) : null;
    return match ? `${match[1]} ${match[2]}:${match[3] ?? '00'}` : null;
}

/** The `at` a "date" stop rule stores for what the picker holds: the same wall time, read as UTC (the label says UTC). */
export function pickerValueToStopRuleAt(value: string | null): string | undefined {
    const match = value ? WALL_TIME.exec(value) : null;
    return match ? `${match[1]}T${match[2]}:${match[3] ?? '00'}Z` : undefined;
}
