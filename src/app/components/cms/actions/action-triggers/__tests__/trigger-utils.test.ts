/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { buildActionWriteTableFields, isRecordTriggerCode, buildTriggerConfigPayload } from '../trigger-utils';

describe('trigger utils', () => {
    it('sends id_data_tables only for record triggers', () => {
        expect(buildActionWriteTableFields('finished', '12', {}).id_data_tables).toBe(12);
        expect(buildActionWriteTableFields('finished', '12', {}).trigger_config).toBeNull();
        expect(buildActionWriteTableFields('group_joined', '', { group_ids: [1] }).id_data_tables).toBeNull();
        expect(buildActionWriteTableFields('group_joined', '12', { group_ids: [1] }).trigger_config).toEqual({ group_ids: [1] });
    });

    it('builds time trigger_config with at and days_of_week', () => {
        const cfg = buildTriggerConfigPayload('time', {
            group_ids: [2],
            time: { at: '09:30', days_of_week: ['monday', 'friday'] },
        });
        expect(cfg).toEqual({
            group_ids: [2],
            time: { at: '09:30', days_of_week: ['monday', 'friday'] },
        });
    });

    it('clears table fields when switching away from record trigger', () => {
        expect(isRecordTriggerCode('updated')).toBe(true);
        expect(isRecordTriggerCode('time')).toBe(false);
    });
});