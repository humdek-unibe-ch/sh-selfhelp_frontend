/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { PERMISSIONS as SharedPermissions } from '@selfhelp/shared';

/**
 * User data response structure from /auth/user-data endpoint.
 *
 * With the BFF migration the raw JWT is never exposed to the browser
 * (httpOnly cookies only), so the `IJwtPayload` interface previously
 * declared here is intentionally omitted.
 */
export interface IUserDataResponse {
    status: number;
    message: string;
    error: string | null;
    logged_in: boolean;
    meta: {
        version: string;
        timestamp: string;
    };
    data: IUserData;
}

/**
 * User data structure containing full user information
 */
export interface IUserData {
    id: number;
    email: string;
    name: string | null;
    user_name: string | null;
    blocked: boolean;
    /** Issue #29: whether the backend may send this user scheduled push notifications. */
    receives_notifications: boolean;
    /** Issue #29: whether the backend may send this user scheduled (non-system) emails. */
    receives_emails: boolean;
    /**
     * Opaque token that rotates whenever this user's ACL/permissions are
     * invalidated on the backend. The frontend compares it across requests
     * to decide when to invalidate the navigation cache.
     */
    acl_version: string | null;
    /**
     * Access stamp (C5): the first 16 hex characters of SHA-256 over this user's `acl_version`
     * and the sorted `id:acl_version` pairs of their groups and roles. Every API reply to a
     * signed-in caller carries the same value as `X-Acl-Stamp`; a different one means the
     * access changed and this user data is stale. Absent from an older core.
     */
    acl_stamp?: string | null;
    language: {
        id: number | null;
        locale: string | null;
        name: string | null;
    };
    /**
     * Timezone is `null` when the user has no timezone set AND the CMS
     * default timezone is not configured (or its lookup is missing).
     * Field names mirror `UserDataService::getUserTimezoneInfo()` and the
     * `auth/user_data.json` response schema: `code` is the lookup code
     * (e.g. `Europe/Zurich`), `name` is the human label.
     */
    timezone: {
        id: number;
        code: string;
        name: string;
        description: string | null;
    } | null;
    roles: Array<{
        id: number;
        name: string;
        description: string | null;
        /** Full-access role (rule 4.11: the server says so; never found by name). */
        is_superuser: boolean;
    }>;
    permissions: string[];
    groups: Array<{
        id: number;
        name: string;
        description: string | null;
    }>;
}

/**
 * Extended user interface that includes roles and permissions from user-data endpoint
 * This replaces the JWT-based user data
 */
export interface IAuthUser {
    id: number;
    email: string;
    name: string;
    user_name: string | null;
    blocked: boolean;
    /** Issue #29: whether the backend may send scheduled push notifications. */
    receivesNotifications: boolean;
    /** Issue #29: whether the backend may send scheduled (non-system) emails. */
    receivesEmails: boolean;
    /** ACL version mirrored from the user-data response */
    aclVersion: string | null;
    /** Access stamp mirrored from the user-data response (see `IUserData.acl_stamp`). */
    aclStamp?: string | null;
    roles: Array<{
        id: number;
        name: string;
        description: string | null;
        /** Full-access role (rule 4.11: the server says so; never found by name). */
        is_superuser: boolean;
    }>;
    permissions: string[];
    groups: Array<{
        id: number;
        name: string;
        description: string | null;
    }>;
    /** User's preferred language ID */
    languageId: number | null;
    /** User's preferred language locale */
    languageLocale: string | null;
    /** User's preferred language name */
    languageName: string | null;
    /** User's timezone ID */
    timezoneId: number | null;
    /** User's timezone lookup code */
    timezoneLookupCode: string | null;
    /** User's timezone display value */
    timezoneLookupValue: string | null;
}

/**
 * Permission constants - comprehensive list based on API permissions
 */
export const PERMISSIONS = {
    // Admin access
    ADMIN_ACCESS: 'admin.access',

    // Action translations

    // Actions (CRUD)
    // `arms.read` shapes responses only (no route): without it a randomized action's arms, texts,
    // summary and seed are hidden (contracts C10, C19).
    ADMIN_ACTION_ARMS_READ: 'admin.action.arms.read',
    ADMIN_ACTION_CREATE: 'admin.action.create',
    ADMIN_ACTION_DELETE: 'admin.action.delete',
    ADMIN_ACTION_READ: 'admin.action.read',
    ADMIN_ACTION_UPDATE: 'admin.action.update',

    // Assets (CRUD)
    ADMIN_ASSET_CREATE: 'admin.asset.create',
    ADMIN_ASSET_DELETE: 'admin.asset.delete',
    ADMIN_ASSET_READ: 'admin.asset.read',
    ADMIN_ASSET_UPDATE: 'admin.asset.update',

    // Audit
    ADMIN_AUDIT_READ: 'admin.audit.read',

    // Cache management
    ADMIN_CACHE_CLEAR: 'admin.cache.clear',
    ADMIN_CACHE_MANAGE: 'admin.cache.manage',
    ADMIN_CACHE_READ: 'admin.cache.read',

    // Dashboard analytics (anonymous page-view aggregates)
    ADMIN_ANALYTICS_READ: 'admin.analytics.read',

    // Navigation menu builder
    ADMIN_NAVIGATION_READ: 'admin.navigation.read',
    ADMIN_NAVIGATION_UPDATE: 'admin.navigation.update',
    ADMIN_NAVIGATION_EXPORT: 'admin.navigation.export',
    ADMIN_NAVIGATION_IMPORT: 'admin.navigation.import',

    // CMS Preferences
    ADMIN_CMS_PREFERENCES_READ: 'admin.cms_preferences.read',

    // First-class CMS apps (CMS-in-CMS product unit) — canonical strings in @selfhelp/shared
    ADMIN_CMS_APP_READ: SharedPermissions.ADMIN_CMS_APP_READ,
    ADMIN_CMS_APP_CREATE: SharedPermissions.ADMIN_CMS_APP_CREATE,
    ADMIN_CMS_APP_UPDATE: SharedPermissions.ADMIN_CMS_APP_UPDATE,
    ADMIN_CMS_APP_DELETE: SharedPermissions.ADMIN_CMS_APP_DELETE,

    // Data operations
    ADMIN_DATA_DELETE: 'admin.data.delete',
    ADMIN_DATA_DELETE_COLUMNS: 'admin.data.delete_columns',
    ADMIN_DATA_UPDATE_COLUMNS: 'admin.data.update_columns',
    ADMIN_DATA_UPDATE_TABLES: 'admin.data.update_tables',
    ADMIN_DATA_READ: 'admin.data.read',

    // Group management
    ADMIN_GROUP_ACL: 'admin.group.acl',
    ADMIN_GROUP_CREATE: 'admin.group.create',
    ADMIN_GROUP_DELETE: 'admin.group.delete',
    ADMIN_GROUP_READ: 'admin.group.read',
    ADMIN_GROUP_UPDATE: 'admin.group.update',

    // Page version management
    ADMIN_PAGE_VERSION_COMPARE: 'admin.page_version.compare',
    ADMIN_PAGE_VERSION_DELETE: 'admin.page_version.delete',
    ADMIN_PAGE_VERSION_PUBLISH: 'admin.page_version.publish',
    ADMIN_PAGE_VERSION_READ: 'admin.page_version.read',

    // Pages (CRUD)
    ADMIN_PAGE_CREATE: 'admin.page.create',
    ADMIN_PAGE_DELETE: 'admin.page.delete',
    ADMIN_PAGE_EXPORT: 'admin.page.export',
    ADMIN_PAGE_READ: 'admin.page.read',
    ADMIN_PAGE_UPDATE: 'admin.page.update',

    // Permissions
    ADMIN_PERMISSION_READ: 'admin.permission.read',

    // Plugins
    ADMIN_PLUGINS_MANAGE: 'admin.plugins.manage',
    ADMIN_PLUGINS_EXECUTE: 'admin.plugins.execute',
    ADMIN_PLUGINS_PURGE: 'admin.plugins.purge',

    // Roles (CRUD)
    ADMIN_ROLE_CREATE: 'admin.role.create',
    ADMIN_ROLE_DELETE: 'admin.role.delete',
    ADMIN_ROLE_PERMISSIONS: 'admin.role.permissions',
    ADMIN_ROLE_READ: 'admin.role.read',
    ADMIN_ROLE_UPDATE: 'admin.role.update',

    // Scheduled jobs
    ADMIN_SCHEDULED_JOB_CANCEL: 'admin.scheduled_job.cancel',
    ADMIN_SCHEDULED_JOB_DELETE: 'admin.scheduled_job.delete',
    ADMIN_SCHEDULED_JOB_EXECUTE: 'admin.scheduled_job.execute',
    ADMIN_SCHEDULED_JOB_MANAGE: 'admin.scheduled_job.manage',
    ADMIN_SCHEDULED_JOB_READ: 'admin.scheduled_job.read',

    // Sections
    ADMIN_SECTION_DELETE: 'admin.section.delete',
    ADMIN_SECTION_READ: 'admin.section.read',

    // Registration codes
    ADMIN_REGISTRATION_CODE_CREATE: 'admin.registration_code.create',
    ADMIN_REGISTRATION_CODE_READ: 'admin.registration_code.read',

    // Languages
    ADMIN_LANGUAGE_READ: 'admin.language.read',
    ADMIN_LANGUAGE_UPDATE: 'admin.language.update',

    // System texts and global values (the text store)
    ADMIN_TEXT_READ: 'admin.text.read',
    ADMIN_TEXT_UPDATE: 'admin.text.update',

    // System maintenance (instance-scoped update flow)
    ADMIN_SYSTEM_READ: 'admin.system.read',
    ADMIN_SYSTEM_UPDATE: 'admin.system.update',
    ADMIN_SYSTEM_MAINTENANCE: 'admin.system.maintenance',

    // Mobile preview (page-editor live preview session mint)
    ADMIN_MOBILE_PREVIEW_CREATE: 'admin.mobile_preview.create',
    // Mobile/web Live Preview (full-screen, new-tab "test the real flow" surface)
    ADMIN_MOBILE_PREVIEW_READ: 'admin.mobile_preview.read',

    // User management
    ADMIN_USER_BLOCK: 'admin.user.block',
    ADMIN_USER_CREATE: 'admin.user.create',
    ADMIN_USER_DELETE: 'admin.user.delete',
    ADMIN_USER_IMPERSONATE: 'admin.user.impersonate',
    ADMIN_USER_READ: 'admin.user.read',
    ADMIN_USER_UPDATE: 'admin.user.update',

    // Forms: write for a participant the person manages (contract C6)
    FORM_ON_BEHALF: 'form.on_behalf',
} as const;
