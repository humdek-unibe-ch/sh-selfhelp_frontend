/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { PermissionChecker } from '../../../../../../utils/permissions.utils';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';

/** Style slice that may carry the CMS "Allow entry on behalf" switch. */
export interface IOnBehalfStyleFields {
    allow_on_behalf?: { content?: string | null };
}

/**
 * Whether the on-behalf picker may be drawn. The server still decides on write; this
 * only gates visibility and whether managed-users is fetched.
 */
export function isOnBehalfPickerVisible(
    style: IOnBehalfStyleFields,
    permissionChecker: PermissionChecker | null,
): boolean {
    return style.allow_on_behalf?.content === '1' && permissionChecker?.hasPermission(PERMISSIONS.FORM_ON_BEHALF) === true;
}

/** Refusal codes from `403 user_not_managed` / `400 invalid_on_behalf_of_user_id` (C6). */
export const ON_BEHALF_REFUSAL_CODES = new Set([
    'user_not_managed',
    'on_behalf_not_allowed',
    'on_behalf_not_permitted',
    'not_managed',
    'invalid_on_behalf_of_user_id',
]);