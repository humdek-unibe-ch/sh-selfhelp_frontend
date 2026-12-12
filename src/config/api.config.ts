/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * API Configuration
 * Backend is running at http://localhost/selfhelp
 * Frontend is running at http://localhost:3000/Teilnahme
 *
 * Shared-package alignment
 * ------------------------
 * The `route` strings below mirror the public REST routes that the
 * mobile app consumes via `@selfhelp/shared`. The shared `ENDPOINTS`
 * map carries the full `/cms-api/v1/...` prefix; this file uses the
 * BFF-relative form (without the prefix) because Next.js prepends
 * `/api/cms-api/v1` server-side.
 *
 * If you change a shared endpoint, mirror it here. The shared package
 * is the source of truth for the routes themselves; this file owns the
 * permission metadata, which is web-only.
 *
 * NOTE: when adding a NEW public endpoint, add it to
 * `sh-selfhelp_shared/src/api/endpoints.ts` first so the mobile app
 * gets it for free.
 */

import { PERMISSIONS } from "../types/auth/jwt-payload.types";
import { TRANSLATIONS_READ_PERMISSIONS, TRANSLATIONS_WRITE_PERMISSIONS } from "./admin-screens";
import { ENDPOINTS as SHARED_ENDPOINTS, API_VERSION_PREFIX } from "../shared";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost/symfony';

/** Strip `/cms-api/v1` prefix to map shared endpoints to the BFF-relative form. */
function strip(p: string): string {
    return p.startsWith(API_VERSION_PREFIX) ? p.slice(API_VERSION_PREFIX.length) : p;
}

/** Documentation-only export — proves the routes below match shared. */
export const SHARED_ROUTE_ALIGNMENT = {
    AUTH_LOGIN: strip(SHARED_ENDPOINTS.AUTH.LOGIN),
    AUTH_LOGOUT: strip(SHARED_ENDPOINTS.AUTH.LOGOUT),
    AUTH_FORGOT_PASSWORD: strip(SHARED_ENDPOINTS.AUTH.FORGOT_PASSWORD),
    AUTH_RESET_PASSWORD: strip(SHARED_ENDPOINTS.AUTH.RESET_PASSWORD),
    AUTH_SET_LANGUAGE: strip(SHARED_ENDPOINTS.AUTH.SET_LANGUAGE),
    AUTH_USER_DATA: strip(SHARED_ENDPOINTS.AUTH.USER_DATA),
    PAGES: strip(SHARED_ENDPOINTS.PAGES.LIST),
    PAGES_RESOLVE_ROUTE: strip(SHARED_ENDPOINTS.PAGES.RESOLVE_ROUTE),
    LANGUAGES: strip(SHARED_ENDPOINTS.LANGUAGES),
} as const;

const TRANSLATIONS_READ_LIST = [...TRANSLATIONS_READ_PERMISSIONS];
const TRANSLATIONS_WRITE_LIST = [...TRANSLATIONS_WRITE_PERMISSIONS];

/**
 * Full BFF routing:
 *   - `BASE_URL` is the Next.js `/api/*` catch-all proxy. All app fetches go
 *     here so the browser never talks to Symfony directly and never sees the
 *     access/refresh tokens (they live in httpOnly cookies managed by the
 *     proxy).
 *   - `BACKEND_URL` is still needed for asset URLs (images, uploads) served
 *     directly from Symfony.
 */
export const API_CONFIG = {
    BACKEND_URL: API_BASE_URL,
    BASE_URL: '/api',
    ENDPOINTS: {
        // Authentication endpoints
        AUTH_LOGIN: {
            route: '/auth/login',
            permissions: []
        },
        TWO_FACTOR_VERIFY: {
            route: '/auth/two-factor-verify',
            permissions: []
        },
        AUTH_REGISTER: {
            route: '/auth/register',
            permissions: []
        },
        AUTH_FORGOT_PASSWORD: {
            route: '/auth/forgot-password',
            permissions: []
        },
        AUTH_RESET_PASSWORD: {
            route: '/auth/reset-password',
            permissions: []
        },
        AUTH_LOGOUT: {
            route: '/auth/logout',
            permissions: []
        },
        AUTH_SET_LANGUAGE: {
            route: '/auth/set-language',
            permissions: []
        },
        AUTH_USER_DATA: {
            route: '/auth/user-data',
            permissions: []
        },

        // User profile management endpoints
        USER_UPDATE_NAME: {
            route: '/auth/user/name',
            permissions: []
        },
        USER_UPDATE_PASSWORD: {
            route: '/auth/user/password',
            permissions: []
        },
        USER_DELETE_ACCOUNT: {
            route: '/auth/user/account',
            permissions: []
        },
        USER_UPDATE_TIMEZONE: {
            route: '/auth/user/timezone',
            permissions: []
        },
        USER_UPDATE_COMMUNICATION_PREFERENCES: {
            route: '/auth/user/communication-preferences',
            permissions: []
        },

        // User validation endpoints
        USER_VALIDATE_TOKEN: {
            route: (userId: number, token: string) => `/validate/${userId}/${token}`,
            permissions: []
        },
        USER_COMPLETE_VALIDATION: {
            route: (userId: number, token: string) => `/validate/${userId}/${token}/complete`,
            permissions: []
        },

        // Public pages endpoints
        /**
         * Fetches a list of pages when not logged in.
         * WARNING: When logged in, the backend returns a specific page's content (e.g., 'task' page sections),
         * NOT a list of pages. Use ALL_ROUTES for a consistent list of navigation routes.
         */
        PAGES_GET_ALL: {
            route: '/pages',
            permissions: []
        },
        PAGES_GET_ALL_WITH_LANGUAGE: {
            route: (languageId: number) => `/pages/language/${languageId}`,
            permissions: []
        },
        PAGES_GET_BY_KEYWORD: {
            route: (keyword: string) => `/pages/by-keyword/${encodeURIComponent(keyword)}`,
            permissions: []
        },
        NAVIGATION_GET: {
            route: (languageId?: number) =>
                languageId ? `/navigation?language_id=${languageId}` : '/navigation',
            permissions: []
        },
        NAVIGATION_LAST_VISITED: {
            route: '/navigation/last-visited',
            permissions: []
        },

        // Public languages endpoint
        LANGUAGES: {
            route: '/languages',
            permissions: []
        },

        // Public system texts of one audience in the request language (`language_id` query)
        TEXTS_GET: {
            route: (audience: 'web') => `/texts/${audience}`,
            permissions: []
        },

        // System lookups endpoint (timezones, type codes, weekdays, audit
        // categories). Authenticated-only — anonymous callers get 401 from
        // the JWT firewall — but NOT admin-gated, because public frontend
        // styles such as ProfileStyle consume the timezone list. Was
        // `ADMIN_LOOKUPS` at `/admin/lookups` until Doctrine migration
        // Version20260508160000.
        SYSTEM_LOOKUPS: {
            route: '/lookups',
            permissions: []
        },

        // Admin pages endpoints
        ADMIN_PAGES_GET_ALL: {
            route: '/admin/pages',
            permissions: [PERMISSIONS.ADMIN_PAGE_READ]
        },
        ADMIN_PAGES_GET_ONE: {
            route: (pageId: number) => `/admin/pages/${pageId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_READ]
        },
        ADMIN_PAGES_CREATE: {
            route: '/admin/pages',
            permissions: [PERMISSIONS.ADMIN_PAGE_CREATE]
        },
        ADMIN_PAGES_UPDATE: {
            route: (pageId: number) => `/admin/pages/${pageId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_PAGES_DELETE: {
            route: (pageId: number) => `/admin/pages/${pageId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_DELETE]
        },
        ADMIN_PAGES_SECTIONS_GET: {
            route: (pageId: number) => `/admin/pages/${pageId}/sections`,
            permissions: [PERMISSIONS.ADMIN_PAGE_READ]
        },
        // Mark-deleted restore of a page (C3) and the history of who may reach it (journal kind `page_access`).
        ADMIN_PAGES_RESTORE: {
            route: (pageId: number) => `/admin/pages/${pageId}/restore`,
            permissions: [PERMISSIONS.ADMIN_PAGE_DELETE]
        },
        ADMIN_PAGES_ACCESS_HISTORY: {
            route: (pageId: number) => `/admin/pages/${pageId}/access-history`,
            permissions: [PERMISSIONS.ADMIN_PAGE_READ]
        },
        // Page edit lock (live sync, C9): one path, three methods → one entry per route row.
        // GET also accepts delete/publish/version-delete (read-only status for those callers, F259).
        ADMIN_PAGES_LOCK_GET: {
            route: (pageId: number) => `/admin/pages/${pageId}/lock`,
            permissions: [
                PERMISSIONS.ADMIN_PAGE_UPDATE,
                PERMISSIONS.ADMIN_PAGE_DELETE,
                PERMISSIONS.ADMIN_PAGE_VERSION_PUBLISH,
                PERMISSIONS.ADMIN_PAGE_VERSION_DELETE,
            ]
        },
        ADMIN_PAGES_LOCK_ACQUIRE: {
            route: (pageId: number) => `/admin/pages/${pageId}/lock`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_PAGES_LOCK_RELEASE: {
            route: (pageId: number) => `/admin/pages/${pageId}/lock`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_PAGES_LOCK_TAKE_OVER: {
            route: (pageId: number) => `/admin/pages/${pageId}/lock/take-over`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        // Admin page export/import (issue #30, Phase 5) — portable page bundles
        ADMIN_PAGES_EXPORT: {
            route: '/admin/pages/export',
            permissions: [PERMISSIONS.ADMIN_PAGE_EXPORT]
        },
        ADMIN_PAGES_EXAMPLES: {
            route: '/admin/pages/examples',
            permissions: [PERMISSIONS.ADMIN_PAGE_EXPORT]
        },
        ADMIN_PAGES_EXPORT_SUGGEST: {
            route: (pageId: number) => `/admin/pages/${pageId}/export/suggest`,
            permissions: [PERMISSIONS.ADMIN_PAGE_EXPORT]
        },
        ADMIN_PAGES_IMPORT_VALIDATE: {
            route: '/admin/pages/import/validate',
            permissions: [PERMISSIONS.ADMIN_PAGE_CREATE]
        },
        ADMIN_PAGES_IMPORT: {
            route: '/admin/pages/import',
            permissions: [PERMISSIONS.ADMIN_PAGE_CREATE]
        },
        // First-class CMS apps (ID-stable API; slug resolve for Host Admin UI)
        ADMIN_CMS_APPS_LIST: {
            route: '/admin/cms-apps',
            permissions: [PERMISSIONS.ADMIN_CMS_APP_READ],
        },
        ADMIN_CMS_APPS_CREATE: {
            route: '/admin/cms-apps',
            permissions: [PERMISSIONS.ADMIN_CMS_APP_CREATE],
        },
        ADMIN_CMS_APPS_BY_SLUG: {
            route: (slug: string) => `/admin/cms-apps/by-slug/${encodeURIComponent(slug)}`,
            permissions: [PERMISSIONS.ADMIN_CMS_APP_READ],
        },
        ADMIN_CMS_APPS_UPDATE: {
            route: (id: number) => `/admin/cms-apps/${id}`,
            permissions: [PERMISSIONS.ADMIN_CMS_APP_UPDATE],
        },
        ADMIN_CMS_APPS_DELETE: {
            route: (id: number) => `/admin/cms-apps/${id}`,
            permissions: [PERMISSIONS.ADMIN_CMS_APP_DELETE],
        },
        // Mark-deleted restore (C3): 409 `name_taken` when a live app holds the slug.
        ADMIN_CMS_APPS_RESTORE: {
            route: (id: number) => `/admin/cms-apps/${id}/restore`,
            permissions: [PERMISSIONS.ADMIN_CMS_APP_DELETE],
        },
        ADMIN_CMS_APPS_ASSIGN_PAGE: {
            route: (id: number) => `/admin/cms-apps/${id}/pages`,
            permissions: [PERMISSIONS.ADMIN_CMS_APP_UPDATE],
        },
        ADMIN_CMS_APPS_CHANGE_PAGE_ROLE: {
            route: (id: number, pageId: number) => `/admin/cms-apps/${id}/pages/${pageId}`,
            permissions: [PERMISSIONS.ADMIN_CMS_APP_UPDATE],
        },
        ADMIN_CMS_APPS_UNASSIGN_PAGE: {
            route: (id: number, pageId: number) => `/admin/cms-apps/${id}/pages/${pageId}`,
            permissions: [PERMISSIONS.ADMIN_CMS_APP_UPDATE],
        },
        ADMIN_CMS_APPS_SCAFFOLD: {
            route: (id: number) => `/admin/cms-apps/${id}/scaffold`,
            permissions: [PERMISSIONS.ADMIN_CMS_APP_UPDATE],
        },

        ADMIN_NAVIGATION_GET: {
            route: '/admin/navigation',
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_READ],
        },
        ADMIN_NAVIGATION_MENU_PREVIEW: {
            route: (menuKey: string, languageId?: number) =>
                languageId
                    ? `/admin/navigation/menus/${menuKey}/preview?language_id=${languageId}`
                    : `/admin/navigation/menus/${menuKey}/preview`,
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_READ],
        },
        ADMIN_NAVIGATION_MENU_UPDATE: {
            route: (menuKey: string) => `/admin/navigation/menus/${menuKey}`,
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_UPDATE],
        },
        ADMIN_NAVIGATION_SETTINGS_UPDATE: {
            route: '/admin/navigation/settings',
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_UPDATE],
        },
        ADMIN_NAVIGATION_MENU_HISTORY: {
            route: (menuKey: string) => `/admin/navigation/menus/${menuKey}/history`,
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_READ],
        },
        ADMIN_NAVIGATION_SETTINGS_HISTORY: {
            route: '/admin/navigation/settings/history',
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_READ],
        },
        ADMIN_NAVIGATION_MENU_ITEM_CREATE: {
            route: (menuKey: string) => `/admin/navigation/menus/${menuKey}/items`,
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_UPDATE],
        },
        ADMIN_NAVIGATION_MENU_ITEM_UPDATE: {
            route: (itemId: number) => `/admin/navigation/items/${itemId}`,
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_UPDATE],
        },
        ADMIN_NAVIGATION_MENU_ITEM_DELETE: {
            route: (itemId: number) => `/admin/navigation/items/${itemId}`,
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_UPDATE],
        },
        ADMIN_NAVIGATION_MENU_REORDER: {
            route: (menuKey: string) => `/admin/navigation/menus/${menuKey}/reorder`,
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_UPDATE],
        },
        ADMIN_NAVIGATION_EXPORT: {
            route: '/admin/navigation/export',
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_EXPORT],
        },
        ADMIN_NAVIGATION_IMPORT_VALIDATE: {
            route: '/admin/navigation/import/validate',
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_IMPORT],
        },
        ADMIN_NAVIGATION_IMPORT: {
            route: '/admin/navigation/import',
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_IMPORT],
        },
        SEARCH_PAGES: {
            route: (query: string, languageId?: number) => {
                const params = new URLSearchParams({ query });
                if (languageId) params.set('language_id', String(languageId));
                return `/search/pages?${params.toString()}`;
            },
            permissions: [],
        },
        SEARCH_CONTENT: {
            route: (query: string, languageId?: number) => {
                const params = new URLSearchParams({ query });
                if (languageId) params.set('language_id', String(languageId));
                return `/search?${params.toString()}`;
            },
            permissions: [],
        },

        // Admin languages endpoints
        ADMIN_LANGUAGES_GET_ALL: {
            route: '/admin/languages',
            permissions: [PERMISSIONS.ADMIN_LANGUAGE_READ]
        },
        ADMIN_LANGUAGES_CREATE: {
            route: '/admin/languages',
            permissions: [PERMISSIONS.ADMIN_LANGUAGE_UPDATE]
        },
        ADMIN_LANGUAGES_UPDATE: {
            route: (id: number) => `/admin/languages/${id}`,
            permissions: [PERMISSIONS.ADMIN_LANGUAGE_UPDATE]
        },
        ADMIN_LANGUAGES_DELETE: {
            route: (id: number) => `/admin/languages/${id}`,
            permissions: [PERMISSIONS.ADMIN_LANGUAGE_UPDATE]
        },
        ADMIN_LANGUAGES_RESTORE: {
            route: (id: number) => `/admin/languages/${id}/restore`,
            permissions: [PERMISSIONS.ADMIN_LANGUAGE_UPDATE]
        },

        // System texts and global values (the text store).
        ADMIN_TEXTS_SYSTEM_GET: {
            route: '/admin/texts/system',
            permissions: [PERMISSIONS.ADMIN_TEXT_READ],
        },
        ADMIN_TEXTS_SYSTEM_SAVE: {
            route: '/admin/texts/system',
            permissions: [PERMISSIONS.ADMIN_TEXT_UPDATE],
        },
        ADMIN_TEXTS_GLOBAL_GET: {
            route: '/admin/texts/global',
            permissions: [PERMISSIONS.ADMIN_TEXT_READ],
        },
        ADMIN_TEXTS_GLOBAL_SAVE: {
            route: '/admin/texts/global',
            permissions: [PERMISSIONS.ADMIN_TEXT_UPDATE],
        },
        ADMIN_TEXTS_GLOBAL_HISTORY: {
            route: '/admin/texts/global/history',
            permissions: [PERMISSIONS.ADMIN_TEXT_READ],
        },
        ADMIN_TEXTS_SYSTEM_HISTORY: {
            route: '/admin/texts/system/history',
            permissions: [PERMISSIONS.ADMIN_TEXT_READ],
        },

        // Translation workbench (C3–C7, C11–C12): any one read right of a translatable kind reads, any one update right
        // writes; the server lists and writes only the kinds the caller may read or update.
        ADMIN_TRANSLATIONS_ENTRIES_GET: {
            route: '/admin/translations/entries',
            permissions: TRANSLATIONS_READ_LIST,
        },
        ADMIN_TRANSLATIONS_ENTRIES_SAVE: {
            route: '/admin/translations/entries',
            permissions: TRANSLATIONS_WRITE_LIST,
        },
        ADMIN_TRANSLATIONS_SUMMARY: {
            route: '/admin/translations/summary',
            permissions: TRANSLATIONS_READ_LIST,
        },
        ADMIN_TRANSLATIONS_UNPUBLISHED: {
            route: '/admin/translations/unpublished',
            permissions: TRANSLATIONS_READ_LIST,
        },
        ADMIN_TRANSLATIONS_EXPORT: {
            route: '/admin/translations/export',
            permissions: TRANSLATIONS_READ_LIST,
        },
        ADMIN_TRANSLATIONS_IMPORT_PREVIEW: {
            route: '/admin/translations/import/preview',
            permissions: TRANSLATIONS_READ_LIST,
        },
        ADMIN_TRANSLATIONS_IMPORT_APPLY: {
            route: '/admin/translations/import/apply',
            permissions: TRANSLATIONS_WRITE_LIST,
        },
        ADMIN_NAVIGATION_MENU_ITEM_HISTORY: {
            route: (itemId: number) => `/admin/navigation/items/${itemId}/history`,
            permissions: [PERMISSIONS.ADMIN_NAVIGATION_READ],
        },

        // Admin styles endpoints
        ADMIN_STYLES_GET_ALL: {
            route: '/admin/styles',
            permissions: [PERMISSIONS.ADMIN_ACCESS]
        },
        ADMIN_AI_SECTION_PROMPT_TEMPLATE: {
            route: '/admin/ai/section-prompt-template',
            permissions: [PERMISSIONS.ADMIN_PAGE_EXPORT]
        },

        // Admin CMS preferences endpoints
        ADMIN_CMS_PREFERENCES_GET: {
            route: '/admin/cms-preferences',
            permissions: [PERMISSIONS.ADMIN_CMS_PREFERENCES_READ]
        },

        // Admin assets endpoints
        ADMIN_ASSETS_GET_ALL: {
            route: '/admin/assets',
            permissions: [PERMISSIONS.ADMIN_ASSET_READ]
        },
        ADMIN_ASSETS_GET_ONE: {
            route: (assetId: number) => `/admin/assets/${assetId}`,
            permissions: [PERMISSIONS.ADMIN_ASSET_READ]
        },
        ADMIN_ASSETS_CREATE: {
            route: '/admin/assets',
            permissions: [PERMISSIONS.ADMIN_ASSET_CREATE]
        },
        ADMIN_ASSETS_DELETE: {
            route: (assetId: number) => `/admin/assets/${assetId}`,
            permissions: [PERMISSIONS.ADMIN_ASSET_DELETE]
        },
        // Multipart (optional replacement file), so a POST rather than a PUT.
        ADMIN_ASSETS_UPDATE: {
            route: (assetId: number) => `/admin/assets/${assetId}`,
            permissions: [PERMISSIONS.ADMIN_ASSET_UPDATE]
        },
        ADMIN_ASSETS_BULK_GROUPS: {
            route: '/admin/assets/bulk-groups',
            permissions: [PERMISSIONS.ADMIN_ASSET_UPDATE]
        },
        ADMIN_ASSETS_BULK_FOLDER: {
            route: '/admin/assets/bulk-folder',
            permissions: [PERMISSIONS.ADMIN_ASSET_UPDATE]
        },
        ADMIN_ASSETS_BULK_DELETE: {
            route: '/admin/assets/bulk-delete',
            permissions: [PERMISSIONS.ADMIN_ASSET_DELETE]
        },
        // Revision history and mark-deleted restore of an asset and of a folder (C2, C3).
        ADMIN_ASSETS_HISTORY: {
            route: (assetId: number) => `/admin/assets/${assetId}/history`,
            permissions: [PERMISSIONS.ADMIN_ASSET_READ]
        },
        ADMIN_ASSETS_RESTORE: {
            route: (assetId: number) => `/admin/assets/${assetId}/restore`,
            permissions: [PERMISSIONS.ADMIN_ASSET_DELETE]
        },
        ADMIN_ASSET_FOLDERS_RESTORE: {
            route: (folderId: number) => `/admin/asset-folders/${folderId}/restore`,
            permissions: [PERMISSIONS.ADMIN_ASSET_DELETE]
        },
        ADMIN_ASSET_FOLDERS_GET_ALL: {
            route: '/admin/asset-folders',
            permissions: [PERMISSIONS.ADMIN_ASSET_READ]
        },
        ADMIN_ASSET_FOLDERS_CREATE: {
            route: '/admin/asset-folders',
            permissions: [PERMISSIONS.ADMIN_ASSET_CREATE]
        },
        ADMIN_ASSET_FOLDERS_UPDATE: {
            route: (folderId: number) => `/admin/asset-folders/${folderId}`,
            permissions: [PERMISSIONS.ADMIN_ASSET_UPDATE]
        },
        ADMIN_ASSET_FOLDERS_DELETE: {
            route: (folderId: number) => `/admin/asset-folders/${folderId}`,
            permissions: [PERMISSIONS.ADMIN_ASSET_DELETE]
        },
        // One-time apply of who sees / who manages to every asset in the folder
        // and its subfolders (all or nothing). Core >= 0.1.43.
        ADMIN_ASSET_FOLDERS_ACCESS: {
            route: (folderId: number) => `/admin/asset-folders/${folderId}/access`,
            permissions: [PERMISSIONS.ADMIN_ASSET_UPDATE]
        },
        // Export assets as a downloadable zip bundle (binary files +
        // manifest.json). POST with body { asset_ids?: number[] } (empty/omitted
        // = every readable asset); returns an `application/zip` blob.
        ADMIN_ASSETS_EXPORT: {
            route: '/admin/assets/export',
            permissions: [PERMISSIONS.ADMIN_ASSET_READ]
        },
        // Import an asset zip bundle previously produced by the export endpoint.
        ADMIN_ASSETS_IMPORT: {
            route: '/admin/assets/import',
            permissions: [PERMISSIONS.ADMIN_ASSET_CREATE]
        },

        // Admin users endpoints
        ADMIN_USERS_GET_ALL: {
            route: '/admin/users',
            permissions: [PERMISSIONS.ADMIN_USER_READ]
        },
        ADMIN_USERS_GET_ONE: {
            route: (userId: number) => `/admin/users/${userId}`,
            permissions: [PERMISSIONS.ADMIN_USER_READ]
        },
        ADMIN_USERS_STATS: {
            route: '/admin/users/stats',
            permissions: [PERMISSIONS.ADMIN_USER_READ]
        },
        ADMIN_USERS_BULK_DELETE: {
            route: '/admin/users/bulk-delete',
            permissions: [PERMISSIONS.ADMIN_USER_DELETE]
        },
        ADMIN_USERS_BULK_ADD_TO_GROUP: {
            route: '/admin/users/bulk-add-to-group',
            permissions: [PERMISSIONS.ADMIN_USER_UPDATE]
        },
        ADMIN_USERS_BULK_REMOVE_FROM_GROUP: {
            route: '/admin/users/bulk-remove-from-group',
            permissions: [PERMISSIONS.ADMIN_USER_UPDATE]
        },
        ADMIN_USERS_BULK_SEND_ACTIVATION: {
            route: '/admin/users/bulk-send-activation',
            permissions: [PERMISSIONS.ADMIN_USER_UPDATE]
        },
        ADMIN_USERS_EXPORT_CSV: {
            route: '/admin/users/export',
            permissions: [PERMISSIONS.ADMIN_USER_READ]
        },
        ADMIN_USERS_IMPORT_CSV: {
            route: '/admin/users/import',
            permissions: [PERMISSIONS.ADMIN_USER_CREATE]
        },
        ADMIN_USERS_CREATE: {
            route: '/admin/users',
            permissions: [PERMISSIONS.ADMIN_USER_CREATE]
        },
        ADMIN_USERS_UPDATE: {
            route: (userId: number) => `/admin/users/${userId}`,
            permissions: [PERMISSIONS.ADMIN_USER_UPDATE]
        },
        ADMIN_USERS_DELETE: {
            route: (userId: number) => `/admin/users/${userId}`,
            permissions: [PERMISSIONS.ADMIN_USER_DELETE]
        },
        ADMIN_USERS_BLOCK: {
            route: (userId: number) => `/admin/users/${userId}/block`,
            permissions: [PERMISSIONS.ADMIN_USER_BLOCK]
        },
        ADMIN_USERS_SEND_ACTIVATION: {
            route: (userId: number) => `/admin/users/${userId}/send-activation-mail`,
            permissions: [PERMISSIONS.ADMIN_USER_UPDATE]
        },
        // Destructive, but gated on `admin.user.update` to match the backend
        // route permission for `admin_users_clean_data_v1` — a stricter client
        // gate would hide the action from admins the backend still allows.
        ADMIN_USERS_CLEAN_DATA: {
            route: (userId: number) => `/admin/users/${userId}/clean-data`,
            permissions: [PERMISSIONS.ADMIN_USER_UPDATE]
        },
        ADMIN_USERS_IMPERSONATE: {
            route: (userId: number) => `/admin/users/${userId}/impersonate`,
            permissions: [PERMISSIONS.ADMIN_USER_IMPERSONATE]
        },
        ADMIN_USERS_STOP_IMPERSONATE: {
            route: '/admin/users/stop-impersonate',
            permissions: []
        },
        // Participant timeline (C7): needs read on one of the user's groups as well (superuser passes).
        ADMIN_USERS_TIMELINE: {
            route: (userId: number) => `/admin/users/${userId}/timeline`,
            permissions: [PERMISSIONS.ADMIN_USER_READ]
        },
        // Test-clock skip / reset of a test participant (C11).
        ADMIN_USERS_TEST_CLOCK: {
            route: (userId: number) => `/admin/users/${userId}/test-clock`,
            permissions: [PERMISSIONS.ADMIN_USER_UPDATE]
        },
        // Group and role membership history of one user (journal kind `membership`).
        ADMIN_USERS_MEMBERSHIPS_HISTORY: {
            route: (userId: number) => `/admin/users/${userId}/memberships/history`,
            permissions: [PERMISSIONS.ADMIN_USER_READ]
        },

        // Admin groups endpoints (only paginated endpoint exists)
        ADMIN_GROUPS_GET_ALL: {
            route: '/admin/groups',
            permissions: [PERMISSIONS.ADMIN_GROUP_READ]
        },
        ADMIN_GROUPS_GET_ONE: {
            route: (groupId: number) => `/admin/groups/${groupId}`,
            permissions: [PERMISSIONS.ADMIN_GROUP_READ]
        },
        ADMIN_GROUPS_CREATE: {
            route: '/admin/groups',
            permissions: [PERMISSIONS.ADMIN_GROUP_CREATE]
        },
        ADMIN_GROUPS_UPDATE: {
            route: (groupId: number) => `/admin/groups/${groupId}`,
            permissions: [PERMISSIONS.ADMIN_GROUP_UPDATE]
        },
        ADMIN_GROUPS_DELETE: {
            route: (groupId: number) => `/admin/groups/${groupId}`,
            permissions: [PERMISSIONS.ADMIN_GROUP_DELETE]
        },
        // Revision history and mark-deleted restore (C2, C3).
        ADMIN_GROUPS_HISTORY: {
            route: (groupId: number) => `/admin/groups/${groupId}/history`,
            permissions: [PERMISSIONS.ADMIN_GROUP_READ]
        },
        ADMIN_GROUPS_RESTORE: {
            route: (groupId: number) => `/admin/groups/${groupId}/restore`,
            permissions: [PERMISSIONS.ADMIN_GROUP_DELETE]
        },
        ADMIN_GROUPS_ACLS_UPDATE: {
            route: (groupId: number) => `/admin/groups/${groupId}/acls`,
            permissions: [PERMISSIONS.ADMIN_GROUP_ACL]
        },

        // Admin roles endpoints (only paginated endpoint exists)
        ADMIN_ROLES_GET_ALL: {
            route: '/admin/roles',
            permissions: [PERMISSIONS.ADMIN_ROLE_READ]
        },
        ADMIN_ROLES_GET_ONE: {
            route: (roleId: number) => `/admin/roles/${roleId}`,
            permissions: [PERMISSIONS.ADMIN_ROLE_READ]
        },
        ADMIN_ROLES_CREATE: {
            route: '/admin/roles',
            permissions: [PERMISSIONS.ADMIN_ROLE_CREATE]
        },
        ADMIN_ROLES_UPDATE: {
            route: (roleId: number) => `/admin/roles/${roleId}`,
            permissions: [PERMISSIONS.ADMIN_ROLE_UPDATE]
        },
        ADMIN_ROLES_DELETE: {
            route: (roleId: number) => `/admin/roles/${roleId}`,
            permissions: [PERMISSIONS.ADMIN_ROLE_DELETE]
        },
        // Revision history and mark-deleted restore (C2, C3).
        ADMIN_ROLES_HISTORY: {
            route: (roleId: number) => `/admin/roles/${roleId}/history`,
            permissions: [PERMISSIONS.ADMIN_ROLE_READ]
        },
        ADMIN_ROLES_RESTORE: {
            route: (roleId: number) => `/admin/roles/${roleId}/restore`,
            permissions: [PERMISSIONS.ADMIN_ROLE_DELETE]
        },

        // Admin permissions endpoints
        ADMIN_PERMISSIONS_GET_ALL: {
            route: '/admin/permissions',
            // The role form needs the names to draw its picker, so a role editor
            // may read them too: either right opens the route (rule 4.13).
            permissions: [PERMISSIONS.ADMIN_PERMISSION_READ, PERMISSIONS.ADMIN_ROLE_UPDATE]
        },

        // Admin actions endpoints
        ADMIN_ACTIONS_GET_ALL: {
            route: '/admin/actions',
            permissions: [PERMISSIONS.ADMIN_ACTION_READ]
        },
        // Creating needs its own right (`admin.action.create`, contract C5); editing keeps `admin.action.update`.
        ADMIN_ACTIONS_CREATE: {
            route: '/admin/actions',
            permissions: [PERMISSIONS.ADMIN_ACTION_CREATE]
        },
        ADMIN_ACTIONS_EXPORT: {
            route: '/admin/actions/export',
            permissions: [PERMISSIONS.ADMIN_ACTION_READ]
        },
        ADMIN_ACTIONS_IMPORT: {
            route: '/admin/actions/import',
            permissions: [PERMISSIONS.ADMIN_ACTION_CREATE]
        },
        ADMIN_ACTIONS_GET_ONE: {
            route: (actionId: number) => `/admin/actions/${actionId}`,
            permissions: [PERMISSIONS.ADMIN_ACTION_READ]
        },
        ADMIN_ACTIONS_UPDATE: {
            route: (actionId: number) => `/admin/actions/${actionId}`,
            permissions: [PERMISSIONS.ADMIN_ACTION_UPDATE]
        },
        ADMIN_ACTIONS_DELETE: {
            route: (actionId: number) => `/admin/actions/${actionId}`,
            permissions: [PERMISSIONS.ADMIN_ACTION_DELETE]
        },
        ADMIN_ACTIONS_TRANSLATIONS_GET_ALL: {
            route: (actionId: number) => `/admin/actions/${actionId}/translations`,
            permissions: [PERMISSIONS.ADMIN_ACTION_READ]
        },
        // Pause / resume (C5): resume with overdue queued jobs answers 409 `overdue_decision_required`.
        ADMIN_ACTIONS_PAUSE: {
            route: (actionId: number) => `/admin/actions/${actionId}/pause`,
            permissions: [PERMISSIONS.ADMIN_ACTION_UPDATE]
        },
        ADMIN_ACTIONS_RESUME: {
            route: (actionId: number) => `/admin/actions/${actionId}/resume`,
            permissions: [PERMISSIONS.ADMIN_ACTION_UPDATE]
        },
        // Dry run (C5): writes nothing; the server answers 404 for a record or user the caller may not use.
        ADMIN_ACTIONS_DRY_RUN: {
            route: (actionId: number) => `/admin/actions/${actionId}/dry-run`,
            permissions: [PERMISSIONS.ADMIN_ACTION_READ]
        },
        // Mark-deleted restore (C3): needs the delete right and grant; 409 `name_taken` when a live action took the name.
        ADMIN_ACTIONS_RESTORE: {
            route: (actionId: number) => `/admin/actions/${actionId}/restore`,
            permissions: [PERMISSIONS.ADMIN_ACTION_DELETE]
        },
        // Version history and comparison of an action (journal kind `action`; `403 arms_hidden` without arms.read).
        ADMIN_ACTIONS_HISTORY: {
            route: (actionId: number) => `/admin/actions/${actionId}/history`,
            permissions: [PERMISSIONS.ADMIN_ACTION_READ]
        },
        ADMIN_ACTIONS_COMPARE: {
            route: (actionId: number) => `/admin/actions/${actionId}/compare`,
            permissions: [PERMISSIONS.ADMIN_ACTION_READ]
        },
        // One row per trigger of the action, with the outcome tree (blocks hidden for a blinded caller).
        ADMIN_ACTIONS_TRIGGER_LOGS: {
            route: (actionId: number) => `/admin/actions/${actionId}/trigger-logs`,
            permissions: [PERMISSIONS.ADMIN_ACTION_READ]
        },

        // Frontend CSS classes endpoint
        FRONTEND_CSS_CLASSES_GET_ALL: {
            route: '/frontend/css-classes',
            permissions: []
        },

        // Admin scheduled jobs endpoints
        ADMIN_SCHEDULED_JOBS_GET_ALL: {
            route: '/admin/scheduled-jobs',
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_READ]
        },
        ADMIN_SCHEDULED_JOBS_STATS: {
            route: '/admin/scheduled-jobs/stats',
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_READ]
        },
        ADMIN_SCHEDULED_JOBS_GET_ONE: {
            route: (jobId: number) => `/admin/scheduled-jobs/${jobId}`,
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_READ]
        },
        ADMIN_SCHEDULED_JOBS_EXECUTE: {
            route: (jobId: number) => `/admin/scheduled-jobs/${jobId}/execute`,
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_EXECUTE]
        },
        ADMIN_SCHEDULED_JOBS_DELETE: {
            route: (jobId: number) => `/admin/scheduled-jobs/${jobId}`,
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_DELETE]
        },
        ADMIN_SCHEDULED_JOBS_TRANSACTIONS: {
            route: (jobId: number) => `/admin/scheduled-jobs/${jobId}/transactions`,
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_READ]
        },
        // A job whose delivery is unknown (C18): `sent` closes it, `resend` queues a new attempt (409 `job_redacted` if its content is gone).
        ADMIN_SCHEDULED_JOBS_RESOLVE_DELIVERY: {
            route: (jobId: number) => `/admin/scheduled-jobs/${jobId}/resolve-delivery`,
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_MANAGE]
        },
        // Needs attention (C13): open and resolved items; resolving needs the manage right.
        ADMIN_ATTENTION_LIST: {
            route: '/admin/attention',
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_READ]
        },
        ADMIN_ATTENTION_RESOLVE: {
            route: (itemId: number) => `/admin/attention/${itemId}/resolve`,
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_MANAGE]
        },
        ADMIN_SCHEDULED_JOBS_RUNNER_STATUS: {
            route: '/admin/scheduled-jobs/runner/status',
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_READ]
        },
        ADMIN_SCHEDULED_JOBS_RUNNER_SETTINGS: {
            route: '/admin/scheduled-jobs/runner/settings',
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_MANAGE]
        },
        ADMIN_SCHEDULED_JOBS_RUNNER_ENABLE: {
            route: '/admin/scheduled-jobs/runner/enable',
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_MANAGE]
        },
        ADMIN_SCHEDULED_JOBS_RUNNER_DISABLE: {
            route: '/admin/scheduled-jobs/runner/disable',
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_MANAGE]
        },
        ADMIN_SCHEDULED_JOBS_RUNNER_RUN_NOW: {
            route: '/admin/scheduled-jobs/runner/run-now',
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_EXECUTE]
        },
        ADMIN_SCHEDULED_JOBS_TYPES: {
            route: '/admin/scheduled-jobs/types',
            permissions: [PERMISSIONS.ADMIN_SCHEDULED_JOB_READ]
        },

        // Admin system maintenance / update endpoints (instance-scoped).
        // Routes mirror `@selfhelp/shared` SYSTEM_ENDPOINTS (BFF-relative form).
        ADMIN_SYSTEM_VERSION: {
            route: '/admin/system/version',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_HEALTH: {
            route: '/admin/system/health',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_ADVISORIES: {
            route: '/admin/system/advisories',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_MAINTENANCE: {
            route: '/admin/system/maintenance',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_MAINTENANCE_SET: {
            route: '/admin/system/maintenance',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_MAINTENANCE]
        },
        ADMIN_SYSTEM_UPDATE_PREFLIGHT: {
            route: '/admin/system/update/preflight',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_UPDATE_REQUEST: {
            route: '/admin/system/update/request',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_UPDATE]
        },
        ADMIN_SYSTEM_UPDATE_STATUS: {
            route: '/admin/system/update/status',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_UPDATE_RELEASES: {
            route: '/admin/system/update/releases',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        // Frontend-only update flow: the frontend ships independently of the
        // core, so an instance on the newest core can still move to a newer
        // compatible frontend. Reads guarded by read, the request by update.
        ADMIN_SYSTEM_UPDATE_FRONTEND_RELEASES: {
            route: '/admin/system/update/frontend/releases',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_UPDATE_FRONTEND_PREFLIGHT: {
            route: '/admin/system/update/frontend/preflight',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_UPDATE_FRONTEND_REQUEST: {
            route: '/admin/system/update/frontend/request',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_UPDATE]
        },
        // Mobile-preview update flow: the optional selfhelp-mobile-preview web
        // image ships independently of the core, so it can be enabled/updated
        // on its own. Reads guarded by read, the request by update (reused).
        ADMIN_SYSTEM_UPDATE_MOBILE_PREVIEW_RELEASES: {
            route: '/admin/system/update/mobile-preview/releases',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_UPDATE_MOBILE_PREVIEW_PREFLIGHT: {
            route: '/admin/system/update/mobile-preview/preflight',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_READ]
        },
        ADMIN_SYSTEM_UPDATE_MOBILE_PREVIEW_REQUEST: {
            route: '/admin/system/update/mobile-preview/request',
            permissions: [PERMISSIONS.ADMIN_SYSTEM_UPDATE]
        },
        // Mobile-preview page-editor session mint. NOT the `/cms-api` catch-all:
        // a dedicated BFF route (`POST /api/mobile-preview/session`) keeps the
        // admin JWT server-side; only the opaque one-time code reaches the iframe.
        ADMIN_MOBILE_PREVIEW_SESSION: {
            route: '/mobile-preview/session',
            permissions: [PERMISSIONS.ADMIN_MOBILE_PREVIEW_CREATE]
        },

        // Admin page keywords endpoints
        ADMIN_PAGE_KEYWORDS_GET_ALL: {
            route: '/admin/page-keywords',
            permissions: [PERMISSIONS.ADMIN_ACCESS]
        },

        // Admin page versioning endpoints
        ADMIN_PAGE_VERSIONS_PUBLISH: {
            route: (pageId: number) => `/admin/pages/${pageId}/versions/publish`,
            permissions: [PERMISSIONS.ADMIN_PAGE_VERSION_PUBLISH]
        },
        ADMIN_PAGE_VERSIONS_PUBLISH_SPECIFIC: {
            route: (pageId: number, versionId: number) => `/admin/pages/${pageId}/versions/${versionId}/publish`,
            permissions: [PERMISSIONS.ADMIN_PAGE_VERSION_PUBLISH]
        },
        ADMIN_PAGE_VERSIONS_UNPUBLISH: {
            route: (pageId: number) => `/admin/pages/${pageId}/versions/unpublish`,
            permissions: [PERMISSIONS.ADMIN_PAGE_VERSION_PUBLISH]
        },
        ADMIN_PAGE_VERSIONS_LIST: {
            route: (pageId: number) => `/admin/pages/${pageId}/versions`,
            permissions: [PERMISSIONS.ADMIN_PAGE_VERSION_READ]
        },
        ADMIN_PAGE_VERSIONS_GET_ONE: {
            route: (pageId: number, versionId: number) => `/admin/pages/${pageId}/versions/${versionId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_VERSION_READ]
        },
        // Destructive: the route needs admin.page_version.delete (route row
        // `admin_page_version_delete`); the server also checks the update grant on the version's page (F235).
        ADMIN_PAGE_VERSIONS_DELETE: {
            route: (pageId: number, versionId: number) => `/admin/pages/${pageId}/versions/${versionId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_VERSION_DELETE]
        },
        ADMIN_PAGE_VERSIONS_COMPARE_DRAFT: {
            route: (pageId: number, versionId: number) => `/admin/pages/${pageId}/versions/compare-draft/${versionId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_VERSION_COMPARE]
        },
        ADMIN_PAGE_VERSIONS_HAS_CHANGES: {
            route: (pageId: number) => `/admin/pages/${pageId}/versions/has-changes`,
            permissions: [PERMISSIONS.ADMIN_PAGE_VERSION_READ]
        },
        ADMIN_PAGE_VERSIONS_COMPARE: {
            route: (pageId: number, version1Id: number, version2Id: number) => `/admin/pages/${pageId}/versions/compare/${version1Id}/${version2Id}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_VERSION_COMPARE]
        },
        // Writes to a page: admin.page.update, not export (F237).
        ADMIN_PAGE_VERSIONS_RESTORE_FROM_VERSION: {
            route: (pageId: number, versionId: number) => `/admin/pages/${pageId}/sections/restore-from-version/${versionId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },

        // Admin analytics endpoints (dashboard)
        ADMIN_ANALYTICS_SUMMARY: {
            route: '/admin/analytics/summary',
            permissions: [PERMISSIONS.ADMIN_ANALYTICS_READ]
        },
        ADMIN_ANALYTICS_TODAY: {
            route: '/admin/analytics/today',
            permissions: [PERMISSIONS.ADMIN_ANALYTICS_READ]
        },

        // Admin cache endpoints
        ADMIN_CACHE_STATS: {
            route: '/admin/cache/stats',
            permissions: [PERMISSIONS.ADMIN_CACHE_READ]
        },
        ADMIN_CACHE_CLEAR_ALL: {
            route: '/admin/cache/clear/all',
            permissions: [PERMISSIONS.ADMIN_CACHE_CLEAR]
        },
        ADMIN_CACHE_CLEAR_CATEGORY: {
            route: '/admin/cache/clear/category',
            permissions: [PERMISSIONS.ADMIN_CACHE_CLEAR]
        },
        ADMIN_CACHE_CLEAR_USER: {
            route: '/admin/cache/clear/user',
            permissions: [PERMISSIONS.ADMIN_CACHE_CLEAR]
        },
        ADMIN_CACHE_RESET_STATS: {
            route: '/admin/cache/stats/reset',
            permissions: [PERMISSIONS.ADMIN_CACHE_MANAGE]
        },
        ADMIN_CACHE_HEALTH: {
            route: '/admin/cache/health',
            permissions: [PERMISSIONS.ADMIN_CACHE_READ]
        },
        ADMIN_CACHE_CLEAR_API_ROUTES: {
            route: '/admin/cache/api-routes/clear',
            permissions: [PERMISSIONS.ADMIN_CACHE_CLEAR]
        },

        // Admin section utility endpoints
        ADMIN_SECTIONS_GET_REF_CONTAINERS: {
            route: '/admin/sections/ref-containers',
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_SECTIONS_UNUSED_GET: {
            route: '/admin/sections/unused',
            permissions: [PERMISSIONS.ADMIN_SECTION_READ]
        },
        ADMIN_SECTIONS_UNUSED_DELETE: {
            route: (sectionId: number) => `/admin/sections/unused/${sectionId}`,
            permissions: [PERMISSIONS.ADMIN_SECTION_DELETE]
        },
        ADMIN_SECTIONS_UNUSED_DELETE_ALL: {
            route: '/admin/sections/unused',
            permissions: [PERMISSIONS.ADMIN_SECTION_DELETE]
        },
        // Deleting a section for good: the route row `admin_sections_destroy` needs
        // admin.page.delete (admin.section.delete only covers the Unused sections cleanup).
        ADMIN_SECTIONS_DELETE: {
            route: (sectionId: number) => `/admin/sections/${sectionId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_DELETE]
        },
        ADMIN_SECTIONS_PAGES: {
            route: '/admin/sections/pages',
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },

        // Admin data management endpoints
        ADMIN_DATA_TABLES_LIST: {
            route: '/admin/data/tables',
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        ADMIN_DATA_ROWS_GET: {
            route: '/admin/data',
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        ADMIN_DATA_TABLE_COLUMNS_GET: {
            route: (tableName: string) => `/admin/data/tables/${tableName}/columns`,
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        ADMIN_DATA_TABLE_COLUMNS_DELETE: {
            route: (tableName: string) => `/admin/data/tables/${tableName}/columns`,
            permissions: [PERMISSIONS.ADMIN_DATA_DELETE_COLUMNS]
        },
        ADMIN_DATA_TABLE_COLUMN_DISPLAY_NAME_PATCH: {
            route: (tableName: string) => `/admin/data/tables/${tableName}/columns/display-name`,
            permissions: [PERMISSIONS.ADMIN_DATA_UPDATE_COLUMNS]
        },
        ADMIN_DATA_TABLE_DISPLAY_NAME_PATCH: {
            route: (tableName: string) => `/admin/data/tables/${tableName}/display-name`,
            permissions: [PERMISSIONS.ADMIN_DATA_UPDATE_TABLES]
        },
        ADMIN_DATA_RECORD_DELETE: {
            route: (recordId: number) => `/admin/data/records/${recordId}`,
            permissions: [PERMISSIONS.ADMIN_DATA_DELETE]
        },
        ADMIN_DATA_TABLE_DELETE: {
            route: (tableName: string) => `/admin/data/tables/${tableName}`,
            permissions: [PERMISSIONS.ADMIN_DATA_DELETE]
        },
        // Mark-deleted restore of a table and of one column (C3); 409 `name_taken` when a live namesake exists.
        ADMIN_DATA_TABLE_RESTORE: {
            route: (tableId: number) => `/admin/data/tables/${tableId}/restore`,
            permissions: [PERMISSIONS.ADMIN_DATA_DELETE]
        },
        ADMIN_DATA_TABLE_COLUMN_RESTORE: {
            route: (tableId: number, columnId: number) => `/admin/data/tables/${tableId}/columns/${columnId}/restore`,
            permissions: [PERMISSIONS.ADMIN_DATA_DELETE_COLUMNS]
        },
        // Erase the content of a table (C4): typed table name in `confirm_name`; the table row stays, marked deleted.
        ADMIN_DATA_TABLE_ERASE: {
            route: (tableId: number) => `/admin/data/tables/${tableId}/erase`,
            permissions: [PERMISSIONS.ADMIN_DATA_DELETE]
        },
        // Exclude / include one record from analysis (C12). The route right is `admin.data.read`; the server
        // also needs the update grant on the table and answers 403 without it.
        ADMIN_DATA_RECORD_EXCLUDE: {
            route: (tableId: number, recordId: number) => `/admin/data/tables/${tableId}/records/${recordId}/exclude`,
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        ADMIN_DATA_RECORD_INCLUDE: {
            route: (tableId: number, recordId: number) => `/admin/data/tables/${tableId}/records/${recordId}/include`,
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        ADMIN_DATA_TABLE_EXPORT: {
            route: (tableName: string) => `/admin/data/tables/${tableName}/export`,
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        ADMIN_DATA_TABLES_EXPORT_BULK: {
            route: '/admin/data/tables/bulk-export',
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        // Zip of the uploaded files of the given (shown) records (core 0.1.43).
        ADMIN_DATA_TABLE_FILES_ZIP: {
            route: (tableName: string, recordIds: number[]) =>
                `/admin/data/tables/${encodeURIComponent(tableName)}/files?record_ids=${recordIds.join(',')}`,
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        ADMIN_DATA_QUERY_PREVIEW: {
            route: '/admin/data/query-preview',
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },

        // Form submission endpoints (public access)
        FORMS_SUBMIT: {
            route: '/forms/submit',
            permissions: []
        },
        FORMS_UPDATE: {
            route: '/forms/update',
            permissions: []
        },
        FORMS_DELETE: {
            route: '/forms/delete',
            permissions: []
        },
        // The participants the signed-in person manages (C6): the on-behalf picker. Permission `form.on_behalf`.
        USERS_MANAGED: {
            route: strip(SHARED_ENDPOINTS.USERS.MANAGED),
            permissions: [PERMISSIONS.FORM_ON_BEHALF]
        },
        // Read-only; the backend checks owner / data-table READ per record (core 0.1.43).
        FORMS_FILE: {
            route: (recordId: number, field: string) => `/forms/files/${recordId}/${encodeURIComponent(field)}`,
            permissions: []
        },
        // Every file of a multi-file field as one zip; same per-record check.
        FORMS_FILE_ZIP: {
            route: (recordId: number, field: string) => `/forms/files/${recordId}/${encodeURIComponent(field)}/zip`,
            permissions: []
        },

        // Form lists (`entry-form-list` / `data-view`, core 0.1.44). Participants
        // and guests use them: the server decides access per request (page,
        // section, ownership, table grant), so no route permission is declared.
        // The routes come from the shared map so web and mobile cannot drift.
        FORM_LIST_STATE: {
            route: (sectionId: number) => strip(SHARED_ENDPOINTS.LISTS.STATE(sectionId)),
            permissions: []
        },
        FORM_LIST_QUICK_ACTION: {
            route: (sectionId: number, recordId: number, actionId: string) =>
                strip(SHARED_ENDPOINTS.LISTS.QUICK_ACTION(sectionId, recordId, actionId)),
            permissions: []
        },
        FORM_LIST_HISTORY: {
            route: (sectionId: number, recordId: number) =>
                strip(SHARED_ENDPOINTS.LISTS.HISTORY(sectionId, recordId)),
            permissions: []
        },
        FORM_LIST_VERSION: {
            route: (sectionId: number, recordId: number, version: number) =>
                strip(SHARED_ENDPOINTS.LISTS.VERSION(sectionId, recordId, version)),
            permissions: []
        },
        FORM_LIST_COMPARE: {
            route: (sectionId: number, recordId: number) =>
                strip(SHARED_ENDPOINTS.LISTS.COMPARE(sectionId, recordId)),
            permissions: []
        },
        FORM_LIST_RESTORE: {
            route: (sectionId: number, recordId: number) =>
                strip(SHARED_ENDPOINTS.LISTS.RESTORE(sectionId, recordId)),
            permissions: []
        },
        // Download of a file an earlier version held (opened as a link, never fetched as JSON).
        FORM_LIST_VERSION_FILE: {
            route: (sectionId: number, recordId: number, version: number, fieldKey: string) =>
                strip(SHARED_ENDPOINTS.LISTS.VERSION_FILE(sectionId, recordId, version, fieldKey)),
            permissions: []
        },
        // Admin data-browser record history (contract 6)
        ADMIN_DATA_RECORD_HISTORY: {
            route: (tableName: string, recordId: number) =>
                strip(SHARED_ENDPOINTS.ADMIN_DATA_HISTORY.HISTORY(tableName, recordId)),
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        ADMIN_DATA_RECORD_VERSION: {
            route: (tableName: string, recordId: number, version: number) =>
                strip(SHARED_ENDPOINTS.ADMIN_DATA_HISTORY.VERSION(tableName, recordId, version)),
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        ADMIN_DATA_RECORD_RESTORE: {
            route: (tableName: string, recordId: number) =>
                strip(SHARED_ENDPOINTS.ADMIN_DATA_HISTORY.RESTORE(tableName, recordId)),
            permissions: [PERMISSIONS.ADMIN_DATA_READ]
        },
        // Admin section creation endpoints
        ADMIN_PAGES_CREATE_SECTION: {
            route: (pageId: number) => `/admin/pages/${pageId}/sections/create`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_SECTIONS_CREATE_CHILD: {
            route: (pageId: number, parentSectionId: number) => `/admin/pages/${pageId}/sections/${parentSectionId}/sections/create`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },

        // Admin section management endpoints
        ADMIN_PAGES_ADD_SECTION: {
            route: (pageId: number) => `/admin/pages/${pageId}/sections`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_PAGES_REMOVE_SECTION: {
            route: (pageId: number, sectionId: number) => `/admin/pages/${pageId}/sections/${sectionId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
           ADMIN_PAGES_BULK_REMOVE_SECTION: {
            route: (pageId: number) => `/admin/pages/${pageId}/sections`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_SECTIONS_ADD: {
            route: (pageId: number, parentSectionId: number) => `/admin/pages/${pageId}/sections/${parentSectionId}/sections`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_SECTIONS_REMOVE: {
            route: (pageId: number, parentSectionId: number, childSectionId: number) => `/admin/pages/${pageId}/sections/${parentSectionId}/sections/${childSectionId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_SECTIONS_UPDATE: {
            route: (pageId: number, sectionId: number) => `/admin/pages/${pageId}/sections/${sectionId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        ADMIN_SECTIONS_GET_ONE: {
            route: (pageId: number, sectionId: number) => `/admin/pages/${pageId}/sections/${sectionId}`,
            permissions: [PERMISSIONS.ADMIN_PAGE_READ]
        },
        // Unified context-aware interpolation variable picker (issue #56 v2). One
        // endpoint for every editor surface; `context` (section|page|action|global)
        // and optional `id` are passed as query params. The backend enforces
        // admin.page.read and only returns tokens that interpolate at runtime.
        ADMIN_INTERPOLATION_VARIABLES: {
            route: '/admin/interpolation/variables',
            permissions: [PERMISSIONS.ADMIN_PAGE_READ]
        },

        // Admin section export/import endpoints
        ADMIN_SECTIONS_EXPORT_PAGE: {
            route: (pageId: number) => `/admin/pages/${pageId}/sections/export`,
            permissions: [PERMISSIONS.ADMIN_PAGE_EXPORT]
        },
        ADMIN_SECTIONS_EXPORT_SECTION: {
            route: (pageId: number, sectionId: number) => `/admin/pages/${pageId}/sections/${sectionId}/export`,
            permissions: [PERMISSIONS.ADMIN_PAGE_EXPORT]
        },
        // Writes to a page: admin.page.update, not export (F237).
        ADMIN_SECTIONS_IMPORT_TO_PAGE: {
            route: (pageId: number) => `/admin/pages/${pageId}/sections/import`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },
        // Writes to a page: admin.page.update, not export (F237).
        ADMIN_SECTIONS_IMPORT_TO_SECTION: {
            route: (pageId: number, parentSectionId: number) => `/admin/pages/${pageId}/sections/${parentSectionId}/import`,
            permissions: [PERMISSIONS.ADMIN_PAGE_UPDATE]
        },

        ADMIN_DATA_ACCESS_ROLE_EFFECTIVE_PERMISSIONS: {
            route: (roleId: number) => `/admin/data-access/roles/${roleId}/effective-permissions`,
            permissions: [PERMISSIONS.ADMIN_ROLE_READ]
        },
        ADMIN_DATA_ACCESS_ROLE_PERMISSIONS_SET: {
            route: (roleId: number) => `/admin/data-access/roles/${roleId}/permissions`,
            permissions: [PERMISSIONS.ADMIN_ROLE_UPDATE]
        },
        // Data-access resource types that enabled plugins add (e.g. surveys).
        ADMIN_DATA_ACCESS_PLUGIN_RESOURCE_TYPES: {
            route: '/admin/data-access/plugin-resource-types',
            permissions: [PERMISSIONS.ADMIN_ROLE_READ]
        },
        ADMIN_DATA_ACCESS_PLUGIN_RESOURCES: {
            route: (typeCode: string) => `/admin/data-access/plugin-resource-types/${encodeURIComponent(typeCode)}/resources`,
            permissions: [PERMISSIONS.ADMIN_ROLE_READ]
        },

        // Admin registration codes endpoints
        ADMIN_REGISTRATION_CODES_GET_ALL: {
            route: '/admin/registration-codes',
            permissions: [PERMISSIONS.ADMIN_REGISTRATION_CODE_READ]
        },
        ADMIN_REGISTRATION_CODES_GENERATE: {
            route: '/admin/registration-codes/generate',
            permissions: [PERMISSIONS.ADMIN_REGISTRATION_CODE_CREATE]
        },
        ADMIN_REGISTRATION_CODES_EXPORT: {
            route: '/admin/registration-codes/export',
            permissions: [PERMISSIONS.ADMIN_REGISTRATION_CODE_READ]
        },
        ADMIN_REGISTRATION_CODES_STATS: {
            route: '/admin/registration-codes/stats',
            permissions: [PERMISSIONS.ADMIN_REGISTRATION_CODE_READ]
        },
        // Admin audit management endpoints
        ADMIN_AUDIT_DATA_ACCESS_LIST: {
            route: '/admin/audit/data-access',
            permissions: [PERMISSIONS.ADMIN_AUDIT_READ]
        },
        ADMIN_AUDIT_DATA_ACCESS_DETAIL: {
            route: (auditId: number) => `/admin/audit/data-access/${auditId}`,
            permissions: [PERMISSIONS.ADMIN_AUDIT_READ]
        },
        ADMIN_AUDIT_DATA_ACCESS_STATS: {
            route: '/admin/audit/data-access/stats',
            permissions: [PERMISSIONS.ADMIN_AUDIT_READ]
        },

        // Admin plugin manager endpoints
        ADMIN_PLUGINS_LIST: {
            route: '/admin/plugins',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE]
        },
        ADMIN_PLUGINS_AVAILABLE: {
            route: '/admin/plugins/available',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE]
        },
        ADMIN_PLUGIN_DETAIL: {
            route: (pluginId: string) => `/admin/plugins/${pluginId}`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE]
        },
        ADMIN_PLUGIN_INSTALL: {
            route: '/admin/plugins/install',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGIN_INSPECT_ARCHIVE: {
            route: '/admin/plugins/inspect-archive',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE]
        },
        ADMIN_PLUGIN_UPDATE: {
            route: (pluginId: string) => `/admin/plugins/${pluginId}/update`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGIN_ENABLE: {
            route: (pluginId: string) => `/admin/plugins/${pluginId}/enable`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGIN_DISABLE: {
            route: (pluginId: string) => `/admin/plugins/${pluginId}/disable`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGIN_UNINSTALL: {
            route: (pluginId: string) => `/admin/plugins/${pluginId}/uninstall`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGIN_PURGE: {
            route: (pluginId: string) => `/admin/plugins/${pluginId}/purge`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_PURGE]
        },
        ADMIN_PLUGIN_REPAIR: {
            route: (pluginId: string) => `/admin/plugins/${pluginId}/repair`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGIN_REPAIR_ALL: {
            route: '/admin/plugins/repair',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },

        // Admin plugin sources
        ADMIN_PLUGIN_SOURCES_LIST: {
            route: '/admin/plugins/sources',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE]
        },
        ADMIN_PLUGIN_SOURCES_CREATE: {
            route: '/admin/plugins/sources',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGIN_SOURCE_UPDATE: {
            route: (sourceId: number) => `/admin/plugins/sources/${sourceId}`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGIN_SOURCE_DELETE: {
            route: (sourceId: number) => `/admin/plugins/sources/${sourceId}`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },

        // Admin plugin operations
        ADMIN_PLUGIN_OPERATIONS_LIST: {
            route: '/admin/plugins/operations',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE]
        },
        ADMIN_PLUGIN_OPERATION_ROLLBACK: {
            route: (operationId: number) => `/admin/plugins/operations/${operationId}/rollback`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGIN_OPERATION_CANCEL: {
            route: (operationId: number) => `/admin/plugins/operations/${operationId}/cancel`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },

        ADMIN_PLUGIN_FEATURE_FLAGS_SET: {
            route: (pluginId: string) => `/admin/plugins/${pluginId}/feature-flags`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },

        // Admin plugin health + doctor + safe-mode
        ADMIN_PLUGIN_HEALTH: {
            route: (pluginId: string) => `/admin/plugins/${pluginId}/health`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE]
        },
        ADMIN_PLUGINS_DOCTOR: {
            route: '/admin/plugins/doctor',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE]
        },
        ADMIN_PLUGINS_SAFE_MODE_ENABLE: {
            route: '/admin/plugins/safe-mode/enable',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },
        ADMIN_PLUGINS_SAFE_MODE_DISABLE: {
            route: '/admin/plugins/safe-mode/disable',
            permissions: [PERMISSIONS.ADMIN_PLUGINS_EXECUTE]
        },

        // Plugin resource hooks (C7, C12, C14): P8 uses these keys; P6 regenerates api-routes.json
        ADMIN_RESOURCE_USAGE: {
            route: (type: string, id: number) =>
                `/admin/resources/${encodeURIComponent(type)}/${id}/usage`,
            permissions: [PERMISSIONS.ADMIN_ACCESS],
        },
        ADMIN_ACTIONS_PLUGIN_JOB_TYPES: {
            route: '/admin/actions/plugin-job-types',
            permissions: [PERMISSIONS.ADMIN_ACTION_READ],
        },
        ADMIN_PLUGIN_SETTINGS_GET: {
            route: (pluginId: string) => `/admin/plugins/${encodeURIComponent(pluginId)}/settings`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE],
        },
        ADMIN_PLUGIN_SETTINGS_PUT: {
            route: (pluginId: string) => `/admin/plugins/${encodeURIComponent(pluginId)}/settings`,
            permissions: [PERMISSIONS.ADMIN_PLUGINS_MANAGE],
        },

    },
    TIMEOUT: 10000, // 10 seconds
};