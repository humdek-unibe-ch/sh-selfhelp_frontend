/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import {
    groupConfigurationFields,
    MAIL_CONFIG_KEYWORD,
    MOBILE_CONFIG_KEYWORD,
} from '../configurationFieldGroups';

describe('groupConfigurationFields', () => {
    it('groups sh-mobile-config fields into Update required and Update available cards in title/text order', () => {
        // Deliberately shuffled so order comes from the grouping, not the API.
        const fields = [
            { id: 1, name: 'mobile_update_available_dismiss_button' },
            { id: 2, name: 'mobile_update_required_try_again_button' },
            { id: 3, name: 'mobile_update_required_text' },
            { id: 4, name: 'mobile_update_available_title' },
            { id: 5, name: 'mobile_update_required_checking' },
            { id: 6, name: 'mobile_update_required_title' },
            { id: 7, name: 'mobile_update_available_store_button' },
            { id: 8, name: 'mobile_update_required_store_button' },
            { id: 9, name: 'mobile_update_available_text' },
        ];

        const grouped = groupConfigurationFields(MOBILE_CONFIG_KEYWORD, fields);
        expect(grouped).not.toBeNull();
        expect(grouped!.groups.map((g) => g.title)).toEqual([
            'Update required screen',
            'Update available hint',
        ]);
        // Brief: title, text, then the rest (rest keep filter order among equals).
        const requiredNames = grouped!.groups[0].fields.map((f) => f.name);
        expect(requiredNames.slice(0, 2)).toEqual([
            'mobile_update_required_title',
            'mobile_update_required_text',
        ]);
        expect(requiredNames.slice(2).sort()).toEqual([
            'mobile_update_required_checking',
            'mobile_update_required_store_button',
            'mobile_update_required_try_again_button',
        ]);

        const availableNames = grouped!.groups[1].fields.map((f) => f.name);
        expect(availableNames.slice(0, 2)).toEqual([
            'mobile_update_available_title',
            'mobile_update_available_text',
        ]);
        expect(availableNames.slice(2).sort()).toEqual([
            'mobile_update_available_dismiss_button',
            'mobile_update_available_store_button',
        ]);
        expect(grouped!.remaining).toEqual([]);
    });

    it('keeps sh-mail-config Subject/Body grouping and leaves unmatched fields in remaining', () => {
        const fields = [
            { id: 1, name: 'mail_welcome_body' },
            { id: 2, name: 'mail_welcome_subject' },
            { id: 3, name: 'mail_confirm_subject' },
            { id: 4, name: 'mail_confirm_body' },
            { id: 5, name: 'mail_from_email' },
        ];

        const grouped = groupConfigurationFields(MAIL_CONFIG_KEYWORD, fields);
        expect(grouped).not.toBeNull();
        expect(grouped!.groups.map((g) => ({ title: g.title, names: g.fields.map((f) => f.name) }))).toEqual([
            {
                title: 'Welcome e-mail',
                names: ['mail_welcome_subject', 'mail_welcome_body'],
            },
            {
                title: 'Account confirmation',
                names: ['mail_confirm_subject', 'mail_confirm_body'],
            },
        ]);
        expect(grouped!.remaining.map((f) => f.name)).toEqual(['mail_from_email']);
    });

    it('returns null for an ungrouped configuration page', () => {
        expect(groupConfigurationFields('sh-cms-preferences', [{ name: 'default_timezone' }])).toBeNull();
    });
});
