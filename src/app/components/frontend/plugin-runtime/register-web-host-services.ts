/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { setWebHostServices } from '@selfhelp/shared/plugin-sdk';
import { ManagedUsersApi } from '../../../../api/frontend/managed-users.api';

/**
 * Registers web host bridges for plugins (SDK 0.3.0, C6). Idempotent; safe to call
 * again on remount. Call before any plugin bundle loads.
 */
export function registerWebHostServices(): void {
    setWebHostServices({
        users: {
            searchManaged: (params) => ManagedUsersApi.list(params),
        },
    });
}