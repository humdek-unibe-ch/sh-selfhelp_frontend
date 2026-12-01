/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { dataTableCrudAllowsUpdate } from '../data-table-access.utils';

describe('dataTableCrudAllowsUpdate', () => {
    it('reads the bit mask the server sends (create 1, read 2, update 4, delete 8)', () => {
        expect(dataTableCrudAllowsUpdate(15)).toBe(true);
        expect(dataTableCrudAllowsUpdate(6)).toBe(true);
        expect(dataTableCrudAllowsUpdate(4)).toBe(true);
        expect(dataTableCrudAllowsUpdate(2)).toBe(false);
        expect(dataTableCrudAllowsUpdate(11)).toBe(false);
        expect(dataTableCrudAllowsUpdate(0)).toBe(false);
    });

    it('also reads the four-digit string shown in the API reference (create, read, update, delete)', () => {
        expect(dataTableCrudAllowsUpdate('1111')).toBe(true);
        expect(dataTableCrudAllowsUpdate('0010')).toBe(true);
        expect(dataTableCrudAllowsUpdate('1101')).toBe(false);
    });

    it('reads a mask sent as text', () => {
        expect(dataTableCrudAllowsUpdate('15')).toBe(true);
        expect(dataTableCrudAllowsUpdate('2')).toBe(false);
    });

    it('is false, and never throws, for a missing or unknown grant', () => {
        expect(dataTableCrudAllowsUpdate(undefined)).toBe(false);
        expect(dataTableCrudAllowsUpdate(null)).toBe(false);
        expect(dataTableCrudAllowsUpdate('')).toBe(false);
        expect(dataTableCrudAllowsUpdate('abc')).toBe(false);
        expect(dataTableCrudAllowsUpdate(1.5)).toBe(false);
    });
});
