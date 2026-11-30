/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IActionTriggerConfig, TActionTrigger } from '../../../../../shared';

/** Record trigger lookup codes (C5). */
export const RECORD_TRIGGER_CODES = ['started', 'updated', 'finished', 'deleted'] as const satisfies readonly TActionTrigger[];

export const TRIGGER_REQUIRES_GROUPS = ['group_joined', 'group_left', 'time'] as const;
export const TRIGGER_OPTIONAL_GROUPS = ['user_registered', 'user_inactive'] as const;

export function resolveTriggerCode(
    triggerId: string,
    lookups: Array<{ id: number; lookupCode?: string; lookupValue?: string }>,
): string | undefined {
    const numeric = Number(triggerId);
    const byId = lookups.find((l) => l.id === numeric);
    if (byId?.lookupCode) return byId.lookupCode;
    return lookups.find((l) => String(l.id) === triggerId || l.lookupCode === triggerId)?.lookupCode;
}

export function isRecordTriggerCode(code: string | undefined): boolean {
    return code !== undefined && (RECORD_TRIGGER_CODES as readonly string[]).includes(code);
}

export function buildTriggerConfigPayload(
    code: string | undefined,
    draft: IActionTriggerConfig,
): IActionTriggerConfig | null {
    if (!code || isRecordTriggerCode(code)) {
        return null;
    }
    if (code === 'group_joined' || code === 'group_left' || code === 'time') {
        const groupIds = (draft.group_ids ?? []).filter((id) => id > 0);
        if (code === 'time') {
            const at = draft.time?.at?.trim();
            if (!at) return null;
            const time: IActionTriggerConfig['time'] = { at };
            const days = draft.time?.days_of_week?.filter(Boolean);
            if (days && days.length > 0) {
                time.days_of_week = days;
            }
            return { group_ids: groupIds, time };
        }
        return groupIds.length > 0 ? { group_ids: groupIds } : null;
    }
    if (code === 'user_registered') {
        const groupIds = (draft.group_ids ?? []).filter((id) => id > 0);
        return groupIds.length > 0 ? { group_ids: groupIds } : {};
    }
    if (code === 'user_inactive') {
        const inactive = draft.inactive_days;
        const base: IActionTriggerConfig = {};
        if (typeof inactive === 'number' && inactive >= 1) {
            base.inactive_days = inactive;
        }
        const groupIds = (draft.group_ids ?? []).filter((id) => id > 0);
        if (groupIds.length > 0) {
            base.group_ids = groupIds;
        }
        return base;
    }
    return null;
}

export function triggerValidationMissing(
    code: string | undefined,
    dataTableId: string,
    draft: IActionTriggerConfig,
): string[] {
    const missing: string[] = [];
    if (!code) {
        missing.push('Trigger type');
        return missing;
    }
    if (isRecordTriggerCode(code)) {
        if (!dataTableId) {
            missing.push('Data table');
        }
        return missing;
    }
    if (code === 'group_joined' || code === 'group_left' || code === 'time') {
        if ((draft.group_ids ?? []).length === 0) {
            missing.push('At least one group');
        }
    }
    if (code === 'user_inactive') {
        if (typeof draft.inactive_days !== 'number' || draft.inactive_days < 1) {
            missing.push('Inactive days (1 or more)');
        }
    }
    if (code === 'time') {
        if (!draft.time?.at?.trim()) {
            missing.push('Time of day (HH:MM)');
        }
    }
    return missing;
}

export function buildActionWriteTableFields(
    code: string | undefined,
    dataTableId: string,
    draft: IActionTriggerConfig,
): { id_data_tables?: number | null; trigger_config?: IActionTriggerConfig | null } {
    if (isRecordTriggerCode(code)) {
        const id = Number(dataTableId) || 0;
        return {
            id_data_tables: id > 0 ? id : null,
            trigger_config: null,
        };
    }
    const trigger_config = buildTriggerConfigPayload(code, draft);
    return {
        id_data_tables: null,
        trigger_config: trigger_config ?? null,
    };
}