/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import type { IAsset } from '../../../../../api/admin/asset.api';
import { assetAlt } from '../assets.utils';

const asset = {
    translations: [
        { language_id: 1, alt: 'Blaues Bild' },
        { language_id: 2, alt: 'Blue image' },
    ],
} as unknown as Pick<IAsset, 'translations'>;

describe('assetAlt (F631)', () => {
    it('prefers the alt of the default language', () => {
        expect(assetAlt(asset, 2)).toBe('Blue image');
    });

    it('takes the first non-empty alt without a default language', () => {
        expect(assetAlt(asset, null)).toBe('Blaues Bild');
    });

    it('takes the first non-empty alt when the default language has none', () => {
        const withoutEnglish = { translations: [{ language_id: 1, alt: 'Blaues Bild' }, { language_id: 2, alt: ' ' }] } as unknown as Pick<IAsset, 'translations'>;
        expect(assetAlt(withoutEnglish, 2)).toBe('Blaues Bild');
    });
});
