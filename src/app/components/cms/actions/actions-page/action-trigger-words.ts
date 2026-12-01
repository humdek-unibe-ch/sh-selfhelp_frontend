/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IActionDetails } from '../../../../../types/responses/admin/actions.types';
import { describeTriggerCode, isKnownTriggerCode } from '../../../../../utils/trigger-words';

const RECORD_TRIGGER_CODES = new Set(['started', 'updated', 'finished', 'deleted']);

/** The trigger code the server sent on a list row. */
export function resolveActionTriggerCode(action: IActionDetails): string | undefined {
    const raw = action.trigger ?? action.action_trigger_type?.lookup_code;
    return typeof raw === 'string' && raw !== '' ? raw : undefined;
}

/** Words for the trigger code on a list row. */
export function actionTriggerWords(action: IActionDetails): string {
    const code = resolveActionTriggerCode(action);
    if (code !== undefined && isKnownTriggerCode(code)) {
        return describeTriggerCode(code);
    }
    const lookupValue = action.action_trigger_type?.lookup_value;
    if (typeof lookupValue === 'string' && lookupValue !== '') {
        return lookupValue;
    }
    const lookupCode = action.action_trigger_type?.lookup_code;
    if (typeof lookupCode === 'string' && lookupCode !== '') {
        return lookupCode;
    }
    return code ?? '—';
}

/** True when the action listens to a data table (record triggers). */
export function actionUsesDataTable(action: IActionDetails): boolean {
    const code = resolveActionTriggerCode(action);
    return code !== undefined && RECORD_TRIGGER_CODES.has(code);
}