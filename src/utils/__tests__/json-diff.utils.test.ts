/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { diffJsonTexts } from '../json-diff.utils';

describe('diffJsonTexts', () => {
    it('lists only the values that changed, by path', () => {
        const before = JSON.stringify({ randomization_mode: 'sticky', blocks: [{ key: 'aaa', schedule_time: { send_after: 45 } }] });
        const after = JSON.stringify({ randomization_mode: 'per_trigger', blocks: [{ key: 'aaa', schedule_time: { send_after: 45 } }] });

        expect(diffJsonTexts(before, after)).toEqual([
            { path: 'randomization_mode', before: '"sticky"', after: '"per_trigger"' },
        ]);
    });

    it('names list items by their stable key, so a moved block still compares to itself', () => {
        const blockA = { key: 'aaa', name: 'Arm A' };
        const blockB = { key: 'bbb', name: 'Arm B' };
        const before = JSON.stringify({ blocks: [blockA, blockB] });
        const after = JSON.stringify({ blocks: [blockB, { ...blockA, name: 'Arm A (new)' }] });

        expect(diffJsonTexts(before, after)).toEqual([
            { path: 'blocks[aaa].name', before: '"Arm A"', after: '"Arm A (new)"' },
        ]);
    });

    it('reports added and removed paths with a null side', () => {
        const before = JSON.stringify({ stop_rules: [] });
        const after = JSON.stringify({ stop_rules: [{ kind: 'date', at: '2027-03-01T00:00:00Z' }], paused: true });

        expect(diffJsonTexts(before, after)).toEqual([
            { path: 'paused', before: null, after: 'true' },
            { path: 'stop_rules', before: '[]', after: null },
            { path: 'stop_rules[0].at', before: null, after: '"2027-03-01T00:00:00Z"' },
            { path: 'stop_rules[0].kind', before: null, after: '"date"' },
        ]);
    });

    it('returns an empty list for texts that only differ in key order', () => {
        expect(diffJsonTexts('{"a":1,"b":2}', '{"b":2,"a":1}')).toEqual([]);
    });

    it('returns null when a side is not a JSON object or list, so the caller shows the texts', () => {
        expect(diffJsonTexts('plain old text', '{"a":1}')).toBeNull();
        expect(diffJsonTexts('{"a":1}', null)).toBeNull();
        expect(diffJsonTexts('{broken', '{"a":1}')).toBeNull();
    });
});
