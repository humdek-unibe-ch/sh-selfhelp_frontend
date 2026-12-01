/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import {
    NOTIFICATION_JOB_TYPES,
    copyJobWithoutKeys,
    notificationTranslationBase,
    plainTextOf,
    textInEveryLanguage,
} from '../config-keys';
import { sanitizeActionConfigOnLoad } from '../sanitize-config';

describe('stable config keys', () => {
    it('drops job key when copying', () => {
        const copied = copyJobWithoutKeys({
            key: 'abc123def456',
            job_name: 'Notify',
            job_type: 'notification',
        });
        expect(copied.key).toBeUndefined();
        expect(copied.job_name).toBe('Notify');
    });

    it('uses block/job keys in translation paths when present', () => {
        const base = notificationTranslationBase(
            { key: 'blk1' },
            { key: 'job1' },
            0,
            0,
        );
        expect(base).toBe('block_blk1.job_job1.notification');
    });

    it('strips impersonate_user_code from loaded configs', () => {
        const cfg = sanitizeActionConfigOnLoad({
            blocks: [],
            selected_overwrite_variables: ['send_after', 'impersonate_user_code'],
        });
        expect(cfg.selected_overwrite_variables).toEqual(['send_after']);
    });
});

describe('plain texts in a notification (F1-P6-A1)', () => {
    const noTexts = {};

    it('lists the job types that hold a notification', () => {
        expect(NOTIFICATION_JOB_TYPES).toEqual([
            'notification',
            'notification_with_reminder',
            'notification_with_reminder_for_diary',
        ]);
    });

    it('returns a text that is not a text key', () => {
        expect(plainTextOf('Welcome back', noTexts)).toBe('Welcome back');
        expect(plainTextOf('<p>Thanks for {{user_name}}</p>', noTexts)).toBe('<p>Thanks for {{user_name}}</p>');
    });

    it('returns null for nothing and for blanks', () => {
        expect(plainTextOf(undefined, noTexts)).toBeNull();
        expect(plainTextOf('', noTexts)).toBeNull();
        expect(plainTextOf('   ', noTexts)).toBeNull();
    });

    it('returns null for the text keys of a job and of a reminder, with stable keys and with positions', () => {
        expect(plainTextOf('block_qablockkey0001.job_qajobkey000001.notification.subject', noTexts)).toBeNull();
        expect(plainTextOf('block_qablockkey0001.job_qajobkey000001.notification.body', noTexts)).toBeNull();
        expect(plainTextOf('block_0.job_0.notification.subject', noTexts)).toBeNull();
        expect(plainTextOf('block_k1.job_k2.reminders.k3.notification.body', noTexts)).toBeNull();
        expect(plainTextOf('block_0.job_1.reminders.0.notification.subject', noTexts)).toBeNull();
    });

    it('returns a text that only looks like a key but is not one', () => {
        expect(plainTextOf('block_a.job_b.notification.title', noTexts)).toBe('block_a.job_b.notification.title');
        expect(plainTextOf('see block_a.job_b.notification.subject', noTexts)).toBe('see block_a.job_b.notification.subject');
    });

    it('returns null for a value that names a saved text, whatever it looks like', () => {
        expect(plainTextOf('welcome_subject', { welcome_subject: { 2: 'Hallo' } })).toBeNull();
        expect(plainTextOf('welcome_subject', noTexts)).toBe('welcome_subject');
        // a text of the same name as an inherited object property is still a text
        expect(plainTextOf('constructor', noTexts)).toBe('constructor');
    });

    it('puts one text into every language', () => {
        expect(textInEveryLanguage('Hi', [2, 3])).toEqual({ 2: 'Hi', 3: 'Hi' });
        expect(textInEveryLanguage('Hi', [])).toEqual({});
    });
});
