/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { describeRevisionRef, parseRevisionRef } from '../revision-refs';

describe('revision references (contract C1)', () => {
    it('parses an action, a record and a resource reference', () => {
        expect(parseRevisionRef('action:3@v2')).toEqual({ kind: 'action', id: 3, version: 2 });
        expect(parseRevisionRef('record:812@v5')).toEqual({ kind: 'record', id: 812, version: 5 });
        expect(parseRevisionRef('res:cms_app:7@v1')).toEqual({ kind: 'res:cms_app', id: 7, version: 1 });
    });

    it('is null for text that is not a reference', () => {
        expect(parseRevisionRef('action:3')).toBeNull();
        expect(parseRevisionRef('job:17:planned')).toBeNull();
        expect(parseRevisionRef('')).toBeNull();
        expect(parseRevisionRef(null)).toBeNull();
        expect(parseRevisionRef(undefined)).toBeNull();
    });

    it('words a reference for a person', () => {
        expect(describeRevisionRef('action:3@v2')).toBe('Action 3, version 2');
        expect(describeRevisionRef('record:812@v5')).toBe('Record 812, version 5');
        expect(describeRevisionRef('res:cms_app:7@v1')).toBe('Resource 7, version 1');
        expect(describeRevisionRef('not a ref')).toBe('not a ref');
        expect(describeRevisionRef(null)).toBe('');
    });
});
