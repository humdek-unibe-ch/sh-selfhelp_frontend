/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type {
    IActionBlockConfig,
    IActionJobConfig,
    IActionReminderConfig,
} from '../../../../../types/requests/admin/actions.types';

type TKeyed = { key?: string };

export function stripKey<T extends TKeyed>(item: T): T {
    const { key: _removed, ...rest } = item;
    void _removed;
    return rest as T;
}

export function copyBlockWithoutKeys(block: IActionBlockConfig): IActionBlockConfig {
    return {
        ...stripKey(block),
        jobs: (block.jobs ?? []).map((job) => copyJobWithoutKeys(job)),
    };
}

export function copyJobWithoutKeys(job: IActionJobConfig): IActionJobConfig {
    return {
        ...stripKey(job),
        reminders: (job.reminders ?? []).map((r) => stripKey(r) as IActionReminderConfig),
    };
}

export function copyReminderWithoutKey(reminder: IActionReminderConfig): IActionReminderConfig {
    return stripKey(reminder);
}

/** Translation prefix for notification subject/body (C17). */
export function notificationTranslationBase(
    block: Pick<IActionBlockConfig, 'key'>,
    job: Pick<IActionJobConfig, 'key'>,
    blockIndex: number,
    jobIndex: number,
    reminderKey?: Pick<IActionReminderConfig, 'key'>,
    reminderIndex?: number,
): string {
    const blockPart = block.key ? `block_${block.key}` : `block_${blockIndex}`;
    const jobPart = job.key ? `job_${job.key}` : `job_${jobIndex}`;
    if (reminderIndex !== undefined) {
        const reminderPart = reminderKey?.key ? `reminders.${reminderKey.key}` : `reminders.${reminderIndex}`;
        return `${blockPart}.${jobPart}.${reminderPart}.notification`;
    }
    return `${blockPart}.${jobPart}.notification`;
}

/** The job types whose job holds a notification: a subject and a body. */
export const NOTIFICATION_JOB_TYPES: readonly string[] = [
    'notification',
    'notification_with_reminder',
    'notification_with_reminder_for_diary',
];

/** A text key as the server names it: `block_<key>.job_<key>[.reminders.<key>].notification.subject` or `.body` (C17). */
const TEXT_KEY_PATTERN = /^block_[^.\s]+\.job_[^.\s]+\.(?:reminders\.[^.\s]+\.)?notification\.(?:subject|body)$/;

/**
 * The text a notification `subject` or `body` holds when it is not a text key. An action written through the
 * API may hold its texts like this: the server accepts it, and a value that names no text is sent as it is, to
 * every language. `translations` are the saved texts by key: a value that is one of them is a key, whatever
 * it looks like. Null for a key, for nothing and for blanks.
 */
export function plainTextOf(
    value: string | undefined,
    translations: Readonly<Record<string, unknown>>,
): string | null {
    if (value === undefined || value.trim() === '') return null;
    if (TEXT_KEY_PATTERN.test(value)) return null;
    if (Object.prototype.hasOwnProperty.call(translations, value)) return null;
    return value;
}

/** The same text for each language, as the editor keeps its texts (language id to text). */
export function textInEveryLanguage(text: string, languageIds: readonly number[]): { [languageId: number]: string } {
    const texts: { [languageId: number]: string } = {};
    for (const languageId of languageIds) {
        texts[languageId] = text;
    }
    return texts;
}