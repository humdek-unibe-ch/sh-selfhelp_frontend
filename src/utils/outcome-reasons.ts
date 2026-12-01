/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The words for the reasons the server gives when a trigger, a block, a job or a reminder did not
 * plan something, or when a job ended without being sent (contracts C5, C17, C18). The same codes
 * appear in a dry run, in the trigger log, on a job and on the participant timeline, so they are
 * worded here, once.
 *
 * @module utils/outcome-reasons
 */

const REASON_TEXTS: Readonly<Record<string, string>> = {
    paused: 'The action is paused.',
    condition_false: 'The condition was not met.',
    condition_error: 'The condition raised an error.',
    no_recipient: 'There is no recipient to send to.',
    arm_removed: 'The participant\'s arm no longer exists in the action.',
    error: 'Planning failed with an error.',
    missing_record_date: 'The record has no date in the field the job is scheduled from.',
    invalid_record_date: 'The date field of the record does not hold a date.',
    stopped: 'A stop rule of the action ended it.',
    paused_skipped: 'Skipped when the action was resumed.',
    action_changed: 'The action was changed or deleted, which cancelled the job.',
    stale: 'A process did not finish.',
    timeout: 'A process did not finish in time.',
    delivery_confirmed: 'The delivery was confirmed by hand.',
};

/** "Some reason" for a code without a word of its own: underscores become spaces, first letter upper case. */
function humanize(code: string): string {
    const text = code.replace(/_/g, ' ').trim();
    return text === '' ? code : text.charAt(0).toUpperCase() + text.slice(1);
}

/** One sentence for a reason code of a trigger outcome or a job; the code itself, humanized, when it has no word yet. */
export function describeOutcomeReason(reason: string | null | undefined): string {
    if (reason === null || reason === undefined || reason === '') {
        return '';
    }
    return Object.prototype.hasOwnProperty.call(REASON_TEXTS, reason) ? REASON_TEXTS[reason] : humanize(reason);
}
