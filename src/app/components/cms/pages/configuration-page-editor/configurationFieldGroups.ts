/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

export const MAIL_CONFIG_KEYWORD = 'sh-mail-config';
export const MOBILE_CONFIG_KEYWORD = 'sh-mobile-config';
/** The settings page whose content are the global values (`{{globals.<name>}}`), texts of the store, not fields. */
export const GLOBAL_VALUES_KEYWORD = 'sh-global-values';

export type TConfigGroupIcon = 'mail' | 'mobile';

/** One card of system texts: the keys `<prefix><member>`, the members in this order. */
export interface ISystemTextGroup {
    title: string;
    prefix: string;
    members: readonly string[];
}

export interface IConfigSystemTexts {
    /** The card above the cards, e.g. "Mail texts". */
    title: string;
    icon: TConfigGroupIcon;
    groups: readonly ISystemTextGroup[];
}

const MAIL_TEXT_GROUPS: ISystemTextGroup[] = [
    { title: 'Welcome e-mail', prefix: 'mail.welcome.', members: ['subject', 'body'] },
    { title: 'Account confirmation', prefix: 'mail.confirm.', members: ['subject', 'body'] },
    { title: 'Password recovery', prefix: 'mail.recovery.', members: ['subject', 'body'] },
    { title: 'Password changed', prefix: 'mail.password_changed.', members: ['subject', 'body'] },
    { title: 'Two-factor authentication', prefix: 'mail.2fa.', members: ['subject', 'body'] },
];

const MOBILE_TEXT_GROUPS: ISystemTextGroup[] = [
    {
        title: 'Update required screen',
        prefix: 'mobile.update_required.',
        members: ['title', 'text', 'checking', 'store_button', 'try_again_button'],
    },
    {
        title: 'Update available hint',
        prefix: 'mobile.update_available.',
        members: ['title', 'text', 'store_button', 'dismiss_button'],
    },
];

/**
 * The configuration pages that show system texts in place, by page keyword. The texts are not fields of the page:
 * they are system texts of the catalogue (`GET` / `PUT /admin/texts/system`).
 */
export const CONFIG_PAGE_SYSTEM_TEXTS: Readonly<Record<string, IConfigSystemTexts>> = {
    [MAIL_CONFIG_KEYWORD]: { title: 'Mail texts', icon: 'mail', groups: MAIL_TEXT_GROUPS },
    [MOBILE_CONFIG_KEYWORD]: { title: 'Mobile app texts', icon: 'mobile', groups: MOBILE_TEXT_GROUPS },
};

export interface IGroupedSystemTexts<T extends { key: string }> {
    title: string;
    prefix: string;
    entries: T[];
}

/**
 * The system texts of a configuration page in its cards: each card holds the keys `<prefix><member>` in the order of
 * its members; a key of no card is left out, an empty card is dropped. Null when the page shows no system texts.
 */
export function groupSystemTexts<T extends { key: string }>(keyword: string, entries: readonly T[]): IGroupedSystemTexts<T>[] | null {
    const config = CONFIG_PAGE_SYSTEM_TEXTS[keyword];
    if (!config) {
        return null;
    }
    const byKey = new Map(entries.map((entry) => [entry.key, entry]));
    return config.groups
        .map((group) => ({
            title: group.title,
            prefix: group.prefix,
            entries: group.members
                .map((member) => byKey.get(group.prefix + member))
                .filter((entry): entry is T => entry !== undefined),
        }))
        .filter((group) => group.entries.length > 0);
}

/** The member of a key within its card (`mobile.update_required.title` -> `title`). */
export function systemTextMember(key: string): string {
    return key.slice(key.lastIndexOf('.') + 1);
}
