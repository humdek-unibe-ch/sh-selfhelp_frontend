/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/** Mantine option value for saving as the signed-in person (no `on_behalf_of_user_id`). */
export const ON_BEHALF_MYSELF_VALUE = '__myself__';

export const ON_BEHALF_TEXT = {
    label: 'Enter for a participant',
    myself: 'Myself',
    savingFor: (name: string) => `Saving for ${name}`,
    savedFor: (name: string) => `Saved for ${name}.`,
    empty: 'No participants found',
    loadMore: 'Load more',
    chooseAgain: 'Choose again',
    resultCount: (shown: number, total: number) =>
        total === 0 ? 'No participants found' : `${shown} of ${total} participants`,
} as const;