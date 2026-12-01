/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The words for the trigger codes of an action (contract C5). One map for every screen that names
 * a trigger: the actions list, the trigger log and the timeline. Unknown codes read as plain words.
 *
 * @module utils/trigger-words
 */

const TRIGGER_WORDS: Readonly<Record<string, string>> = {
    started: 'Record started',
    updated: 'Record updated',
    finished: 'Record finished',
    deleted: 'Record deleted',
    group_joined: 'Group joined',
    group_left: 'Group left',
    user_registered: 'User registered',
    user_inactive: 'User inactive',
    time: 'On a schedule',
};

/** True when the code has its own words. */
export function isKnownTriggerCode(trigger: string): boolean {
    return Object.prototype.hasOwnProperty.call(TRIGGER_WORDS, trigger);
}

/** Words for a trigger code; an unknown code is shown with its underscores as spaces. */
export function describeTriggerCode(trigger: string): string {
    return isKnownTriggerCode(trigger) ? TRIGGER_WORDS[trigger] : trigger.replace(/_/g, ' ');
}
