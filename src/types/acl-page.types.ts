/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * UI shape of one page row in the group page-access dialog.
 * Shared by the ACL modal and `acl-conversion.utils` (types layer).
 */

export interface IAclPage {
    id: number;
    keyword: string;
    /** Public path from the server (`page.url` / ACL `page_url`); shown next to the keyword. */
    url: string;
    title: string | null;
    isSystem: boolean;
    isConfiguration: boolean;
    permissions: {
        select: boolean;
    };
}
