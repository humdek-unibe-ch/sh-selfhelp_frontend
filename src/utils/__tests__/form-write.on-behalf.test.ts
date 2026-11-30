/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import {
    ON_BEHALF_OF_USER_ID_FIELD,
    onBehalfUserIdForWrite,
    withOnBehalfFormData,
    withOnBehalfJson,
} from '../form-write.utils';

describe('form write on behalf (C6)', () => {
    it('adds on_behalf_of_user_id to JSON and multipart', () => {
        expect(withOnBehalfJson({ page_id: 1 }, 42)).toEqual({ page_id: 1, on_behalf_of_user_id: 42 });
        expect(withOnBehalfJson({ page_id: 1 }, null)).toEqual({ page_id: 1 });
        const fd = new FormData();
        fd.append('page_id', '1');
        const out = withOnBehalfFormData(fd, 7);
        expect(out.get(ON_BEHALF_OF_USER_ID_FIELD)).toBe('7');
    });

    it('rejects non-positive ids', () => {
        expect(onBehalfUserIdForWrite(0)).toBeUndefined();
        expect(onBehalfUserIdForWrite(1.5)).toBeUndefined();
    });
});