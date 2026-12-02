/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { INavigationMembershipBadge } from '../types/responses/admin/admin.types';

export type TAdminMenuKey = 'web_header' | 'web_footer' | 'mobile_drawer' | 'mobile_bottom_tabs';

export function pageHasMenuMembership(
    membership: INavigationMembershipBadge[] | undefined,
    menuKey: TAdminMenuKey,
): boolean {
    return (membership ?? []).some((badge) => badge.menu_key === menuKey);
}

export interface IAdminMenuPreviewLink {
    label: string;
    link: string;
    links?: IAdminMenuPreviewLink[];
    id?: number | string;
    menuBuilderLink?: string;
    selectable?: boolean;
    menuIcon?: string | null;
    menuPlatform?: 'web' | 'mobile';
    /** The page is marked deleted: the tree shows it muted with a "Deleted" badge (C3, "Show deleted"). */
    deleted?: boolean;
    /** When the page was marked deleted (ISO 8601); shown in the badge tooltip. */
    deletedAt?: string | null;
}

