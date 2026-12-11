/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { groupSystemTexts, MAIL_CONFIG_KEYWORD, MOBILE_CONFIG_KEYWORD } from '../configurationFieldGroups';

describe('groupSystemTexts', () => {
    it('puts the mobile.update_* keys of sh-mobile-config into the two cards in the order of their members', () => {
        // Deliberately shuffled, with a key of another area: the order comes from the grouping, not from the server
        const entries = [
            { key: 'mobile.update_available.dismiss_button' },
            { key: 'mobile.update_required.try_again_button' },
            { key: 'mobile.update_required.text' },
            { key: 'mobile.form_list.add' },
            { key: 'mobile.update_available.title' },
            { key: 'mobile.update_required.checking' },
            { key: 'mobile.update_required.title' },
            { key: 'mobile.update_available.store_button' },
            { key: 'mobile.update_required.store_button' },
            { key: 'mobile.update_available.text' },
        ];

        const grouped = groupSystemTexts(MOBILE_CONFIG_KEYWORD, entries);

        expect(grouped?.map((group) => ({ title: group.title, keys: group.entries.map((entry) => entry.key) }))).toEqual([
            {
                title: 'Update required screen',
                keys: [
                    'mobile.update_required.title',
                    'mobile.update_required.text',
                    'mobile.update_required.checking',
                    'mobile.update_required.store_button',
                    'mobile.update_required.try_again_button',
                ],
            },
            {
                title: 'Update available hint',
                keys: [
                    'mobile.update_available.title',
                    'mobile.update_available.text',
                    'mobile.update_available.store_button',
                    'mobile.update_available.dismiss_button',
                ],
            },
        ]);
    });

    it('puts the mail.* keys of sh-mail-config into one card per mail, subject before body, and drops empty cards', () => {
        const entries = [
            { key: 'mail.welcome.body' },
            { key: 'mail.welcome.subject' },
            { key: 'mail.confirm.subject' },
            { key: 'mail.confirm.body' },
            { key: 'web.form_list.add' },
        ];

        const grouped = groupSystemTexts(MAIL_CONFIG_KEYWORD, entries);

        expect(grouped?.map((group) => ({ title: group.title, keys: group.entries.map((entry) => entry.key) }))).toEqual([
            { title: 'Welcome e-mail', keys: ['mail.welcome.subject', 'mail.welcome.body'] },
            { title: 'Account confirmation', keys: ['mail.confirm.subject', 'mail.confirm.body'] },
        ]);
    });

    it('returns null for a configuration page without system texts', () => {
        expect(groupSystemTexts('sh-cms-preferences', [{ key: 'mail.welcome.subject' }])).toBeNull();
    });
});
