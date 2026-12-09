/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { getPageTitle } from '../navigation.utils';

describe('getPageTitle', () => {
    it('uses a non-empty title when present', () => {
        expect(getPageTitle({ keyword: 'home', title: 'Home page' })).toBe('Home page');
    });

    it('formats the keyword when title is missing', () => {
        expect(getPageTitle({ keyword: 'my_profile-page' })).toBe('My profile page');
    });
});
