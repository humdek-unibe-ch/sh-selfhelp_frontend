/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

export const MAIL_CONFIG_KEYWORD = 'sh-mail-config';
export const MOBILE_CONFIG_KEYWORD = 'sh-mobile-config';

export interface IConfigFieldGroup {
    title: string;
    prefix: string;
}

export type TConfigGroupIcon = 'mail' | 'mobile';

export interface IConfigPageGrouping {
    groups: IConfigFieldGroup[];
    /** Stable order inside a card (lower first). */
    fieldOrder: (name: string) => number;
    icon: TConfigGroupIcon;
}

const MAIL_FIELD_GROUPS: IConfigFieldGroup[] = [
    { title: 'Welcome e-mail', prefix: 'mail_welcome_' },
    { title: 'Account confirmation', prefix: 'mail_confirm_' },
    { title: 'Password recovery', prefix: 'mail_recovery_' },
    { title: 'Password changed', prefix: 'mail_password_changed_' },
    { title: 'Two-factor authentication', prefix: 'mail_2fa_' },
];

const MOBILE_FIELD_GROUPS: IConfigFieldGroup[] = [
    { title: 'Update required screen', prefix: 'mobile_update_required_' },
    { title: 'Update available hint', prefix: 'mobile_update_available_' },
];

/** Subject before Body within a mail group. */
function mailFieldOrder(name: string): number {
    if (name.endsWith('_subject')) return 0;
    if (name.endsWith('_body')) return 1;
    return 2;
}

/** Title, then body text, then buttons / checking line within a mobile group. */
function mobileFieldOrder(name: string): number {
    if (name.endsWith('_title')) return 0;
    if (name.endsWith('_text')) return 1;
    return 2;
}

/**
 * Configuration pages that group content fields into titled cards by name
 * prefix. Keyed by page keyword; unmatched fields fall back to the normal grid.
 */
export const CONFIG_PAGE_GROUPINGS: Record<string, IConfigPageGrouping> = {
    [MAIL_CONFIG_KEYWORD]: {
        groups: MAIL_FIELD_GROUPS,
        fieldOrder: mailFieldOrder,
        icon: 'mail',
    },
    [MOBILE_CONFIG_KEYWORD]: {
        groups: MOBILE_FIELD_GROUPS,
        fieldOrder: mobileFieldOrder,
        icon: 'mobile',
    },
};

export interface IGroupedConfigFields<T extends { name: string }> {
    groups: Array<IConfigFieldGroup & { fields: T[] }>;
    remaining: T[];
}

/**
 * Split content fields into the page's named cards (by prefix) and any leftover
 * fields for the plain grid. Returns null when the keyword has no grouping.
 */
export function groupConfigurationFields<T extends { name: string }>(
    keyword: string,
    contentFields: T[],
): IGroupedConfigFields<T> | null {
    const grouping = CONFIG_PAGE_GROUPINGS[keyword];
    if (!grouping) {
        return null;
    }

    const remaining = [...contentFields];
    const groups = grouping.groups.map((group) => {
        const groupFields = remaining
            .filter((f) => f.name.startsWith(group.prefix))
            .sort((a, b) => grouping.fieldOrder(a.name) - grouping.fieldOrder(b.name));
        groupFields.forEach((f) => remaining.splice(remaining.indexOf(f), 1));
        return { ...group, fields: groupFields };
    }).filter((group) => group.fields.length > 0);

    return { groups, remaining };
}
