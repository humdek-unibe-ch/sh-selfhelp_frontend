/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IAdminPagesListParams } from '../types/requests/admin/admin-pages-list.types';
/**
 * React Query global configuration with tiered caching.
 *
 * See `docs/developer/ssr-bff-architecture.md` for the full
 * rationale: what is stored here vs in Zustand vs in `nuqs`, why the
 * cache-key space is kept small, and how SSR prefetches seed the cache.
 *
 * Every query picks exactly one tier from `CACHE_TIERS`. There is no legacy
 * `CACHE` or `SPECIAL_CONFIGS` alias — callers import `CACHE_TIERS.<TIER>`
 * directly so the cache policy is visible at the call site.
 *
 * Cache policy overview:
 * - DEFAULT: 60s stale / 5m gc. Sane baseline for anything that doesn't need
 *   a more specific tier.
 * - PAGE_CONTENT: 1s stale / 1m gc. Frontend pages can change rapidly but
 *   SSR prefill means mount refetches are rare.
 * - FRONTEND_PAGES (nav): 10m stale / 30m gc. Genuinely long-lived —
 *   invalidated only when the user's `acl_version` changes
 *   (see `useAclVersionWatcher`).
 * - ADMIN_PAGES: 5m stale / 30m gc. Invalidated after admin mutations.
 * - LOOKUPS / STATIC: 30m stale / 1h gc. Rarely change. `STATIC` is an
 *   alias for callers that aren't strictly about the `lookups` endpoint
 *   but share the same "practically immutable" lifetime.
 * - LANGUAGES: Infinity / Infinity. Manual invalidation if an admin adds
 *   or edits a language.
 * - USER_DATA: 30s stale / 5m gc with `refetchOnWindowFocus` so
 *   `acl_version` rotations are picked up promptly.
 * - REAL_TIME: 0s stale / 30s gc with `refetchOnMount: true`. Opt-in for
 *   queries that must always re-fetch when their screen opens (e.g.
 *   freshly-edited admin data tables). The app default is
 *   `refetchOnMount: false`, so the tier itself carries the opt-in; hooks
 *   spread the tier object instead of copying only `staleTime`.
 * - FORM_LIST: 15s stale / 2m gc with `refetchOnWindowFocus`. The state of an
 *   `entry-form-list` / `data-view` (records other people change); the list's
 *   own writes invalidate it immediately.
 *
 * Global defaults disable `refetchOnWindowFocus` and `refetchOnReconnect`;
 * the per-query `USER_DATA` config opts into focus refetches.
 */

const MINUTE = 60_000;

const CACHE_TIERS = {
    DEFAULT: {
        staleTime: 60_000,
        gcTime: 5 * MINUTE,
    },
    PAGE_CONTENT: {
        staleTime: 1_000,
        gcTime: MINUTE,
    },
    FRONTEND_PAGES: {
        staleTime: 10 * MINUTE,
        gcTime: 30 * MINUTE,
    },
    ADMIN_PAGES: {
        staleTime: 5 * MINUTE,
        gcTime: 30 * MINUTE,
    },
    LOOKUPS: {
        staleTime: 30 * MINUTE,
        gcTime: 60 * MINUTE,
    },
    STATIC: {
        staleTime: 30 * MINUTE,
        gcTime: 60 * MINUTE,
    },
    LANGUAGES: {
        staleTime: Number.POSITIVE_INFINITY,
        gcTime: Number.POSITIVE_INFINITY,
    },
    USER_DATA: {
        staleTime: 30_000,
        gcTime: 5 * MINUTE,
        refetchOnWindowFocus: true,
    },
    REAL_TIME: {
        staleTime: 0,
        gcTime: 30_000,
        // Overrides the app default `refetchOnMount: false` (F472).
        refetchOnMount: true,
    },
    // `entry-form-list` / `data-view` state. A list shows records that other
    // people and other tabs change, so it is only briefly fresh; every write the
    // list itself makes invalidates it at once, and a returning tab refetches.
    FORM_LIST: {
        staleTime: 15_000,
        gcTime: 2 * MINUTE,
        refetchOnWindowFocus: true,
    },
} as const;

/**
 * `refetchOnMount` for a reader that ANOTHER page can invalidate: the users page
 * changing memberships that a groups list counts, an asset write changing the
 * pickers inside a section's details, an erasure emptying a data table.
 *
 * The global default is `refetchOnMount: false` (hydrated data must not refetch
 * on mount). With it, an invalidation made while the reader was unmounted is
 * ignored at the next mount, and the page shows the stale copy until a reload.
 * This refetches on mount only when the cache was invalidated, so cached data is
 * still used first in every other case.
 */
export function refetchOnMountWhenInvalidated(query: { state: { isInvalidated: boolean } }): boolean {
    return query.state.isInvalidated;
}

export const REACT_QUERY_CONFIG = {
    DEFAULT_OPTIONS: {
        queries: {
            staleTime: CACHE_TIERS.DEFAULT.staleTime,
            gcTime: CACHE_TIERS.DEFAULT.gcTime,
            retry: 1,
            retryDelay: (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 30000),
            refetchOnWindowFocus: false,
            refetchOnMount: false,
            refetchOnReconnect: false,
            networkMode: 'online',
        },
        mutations: {
            // Never auto-retry mutations: POST/PUT/DELETE are not idempotent.
            // A retried create that already committed server-side surfaces as a
            // confusing 409 ("already exists") and can race itself into
            // deadlocks. Users retry explicitly from the UI instead.
            retry: 0,
        },
    },

    CACHE_TIERS,

    /**
     * Central registry for React Query keys shared across a reader/writer
     * boundary — i.e. one hook reads a key and a *different* hook or component
     * invalidates it. Sourcing both sides from here is what prevents
     * writer/reader key drift (a writer invalidating a key no reader subscribes
     * to → silent staleness). When a key starts being shared, add it here and
     * reference it from both sides; keys that are defined and invalidated inside
     * a single hook may stay local.
     *
     * Functions return the full key; the matching `*_ALL` constants are the
     * prefix bases writers use to invalidate every variant at once (React Query
     * matches by key prefix).
     */
    QUERY_KEYS: {
        // ── Frontend navigation (public) ──────────────────────────────────
        FRONTEND_PAGES: (languageId: number) => ['frontend-pages', languageId],
        FRONTEND_PAGES_ALL: ['frontend-pages'],
        NAVIGATION: (languageId: number) => ['navigation', languageId],
        NAVIGATION_ALL: ['navigation'],

        // ── System texts (built-in visitor labels, `GET /texts/web`) ──────
        SYSTEM_TEXTS: (languageId: number) => ['system-texts', 'web', languageId] as const,
        SYSTEM_TEXTS_ALL: ['system-texts'],
        // Every system text with its value and override per language (`GET /admin/texts/system`)
        ADMIN_SYSTEM_TEXTS: ['admin-system-texts'],
        // The global values with their texts per language (`GET /admin/texts/global`)
        ADMIN_GLOBAL_TEXTS: ['admin-global-texts'],

        // ── Public page content (keyword-driven) ──────────────────────────
        PAGE_BY_KEYWORD: (keyword: string, languageId: number, preview = false) =>
            ['page-by-keyword', keyword, languageId, preview ? 'preview' : 'published'] as const,
        // Prefix base used by mutations and `useIsFetching` to touch every
        // keyword + language + preview variant at once.
        PAGE_BY_KEYWORD_ALL: ['page-by-keyword'],

        // ── Public page content (path-driven, DB routing — issue #30) ─────
        // Parameterized public URLs (`/reset/42/abc`, `/team/7`) resolve by
        // PATH, not keyword, so two records under one keyword (`/team/7` vs
        // `/team/8`) never collide in cache. Deliberately nested UNDER the
        // `page-by-keyword` prefix so every existing `PAGE_BY_KEYWORD_ALL`
        // invalidation (form submit, page/section edit, ACL rotation, language
        // switch) and the `useIsFetching(PAGE_BY_KEYWORD_ALL)` spinner cover
        // path entries too — no extra invalidation wiring required. The
        // `'__path__'` sentinel can never collide with a real (kebab/underscore)
        // keyword segment.
        PAGE_BY_PATH: (path: string, languageId: number, preview = false) =>
            ['page-by-keyword', '__path__', path, languageId, preview ? 'preview' : 'published'] as const,
        PAGE_BY_PATH_ALL: ['page-by-keyword', '__path__'],

        // ── Form lists (`entry-form-list` / `data-view`) ───────────────────
        // A list's state is keyed by `formListCacheKey` from `@selfhelp/shared`:
        // ['form-list', apiBase, account|'guest', languageId, platform, pageId,
        //  sectionId, normalizedOwnParams]. Never share an entry across accounts:
        // the same URL shows different records to different people. Login,
        // logout and impersonation drop the whole root (`FORM_LIST_ALL`);
        // writers refresh one list through `invalidateFormList` (useFormList).
        FORM_LIST_ALL: ['form-list'],
        // History, version and comparison reads of a record (own root so a
        // list refresh does not drop an open history panel).
        FORM_LIST_HISTORY_ALL: ['form-list-history'],
        // The last element says which version of the page the read acts on: the draft (preview mode)
        // and the published one can allow different things, so they never share an entry.
        FORM_LIST_HISTORY: (authScope: string, sectionId: number, recordId: number, page: number, preview = false) =>
            ['form-list-history', authScope, sectionId, recordId, 'history', page, preview ? 'preview' : 'published'] as const,
        FORM_LIST_VERSION: (authScope: string, sectionId: number, recordId: number, version: number, preview = false) =>
            ['form-list-history', authScope, sectionId, recordId, 'version', version, preview ? 'preview' : 'published'] as const,
        FORM_LIST_COMPARE: (authScope: string, sectionId: number, recordId: number, from: number, to: number, preview = false) =>
            ['form-list-history', authScope, sectionId, recordId, 'compare', from, to, preview ? 'preview' : 'published'] as const,

        // ── Admin page list ───────────────────────────────────────────────
        ADMIN_PAGES: ['admin-pages'],
        /** One admin page list (`{}` = without marked-deleted pages); the admin layout prefetches it, `useAdminPages` reads it. */
        ADMIN_PAGES_LIST: (params: IAdminPagesListParams) => ['admin-pages', params] as const,

        // ── First-class CMS apps ──────────────────────────────────────────
        ADMIN_CMS_APPS: ['admin-cms-apps'],
        ADMIN_CMS_APP: (id: number) => ['admin-cms-apps', id] as const,
        ADMIN_CMS_APP_BY_SLUG: (slug: string) => ['admin-cms-apps', 'slug', slug] as const,

        // ── Admin dashboard analytics ──────────────────────────────────────
        ADMIN_ANALYTICS_SUMMARY: (from: string, to: string, granularity: string, platform: string) =>
            ['admin-analytics', 'summary', from, to, granularity, platform] as const,
        ADMIN_ANALYTICS_TODAY: ['admin-analytics', 'today'],

        // ── Admin navigation (builder overview + sidebar preview) ─────────
        ADMIN_NAVIGATION_OVERVIEW: ['admin-navigation', 'overview'],
        ADMIN_NAVIGATION_PREVIEW: (menuKey: string, languageId: number) =>
            ['admin-navigation', 'preview', menuKey, languageId] as const,
        ADMIN_NAVIGATION_ALL: ['admin-navigation'],

        // ── Admin page editor detail caches ───────────────────────────────
        // `pageId` is the numeric id in the editor and the keyword in
        // keyword-driven callers; `null`/`undefined` mirror the disabled-query
        // and optional-cache key shapes used by the read hooks and invalidations.
        PAGE_SECTIONS: (pageId?: number | string | null) => ['pageSections', pageId],
        PAGE_SECTIONS_ALL: ['pageSections'],
        PAGE_FIELDS: (pageId?: number | string | null) => ['pageFields', pageId],
        /** Root of every PAGE_FIELDS key: the page read carries the caller's `rights`. */
        PAGE_FIELDS_ALL: ['pageFields'],
        // Invalidated by the version mutations. No read hook currently
        // subscribes to this key; kept so the writers reference the registry
        // instead of a literal (forward-compatible invalidation target).
        PAGE_DETAILS: (pageId: number | string) => ['page-details', pageId],

        // ── Page versions / publishing ────────────────────────────────────
        // Writers invalidate the 2-element prefix; the list reader appends its
        // params via `[...PAGE_VERSIONS(pageId), params]`.
        PAGE_VERSIONS: (pageId: number | null) => ['page-versions', pageId],
        PAGE_VERSION: (pageId: number | null, versionId: number | null, includePageJson: boolean) =>
            ['page-version', pageId, versionId, includePageJson],
        VERSION_COMPARISON: (
            pageId: number | null,
            version1Id: number | null,
            version2Id: number | null,
            format: string,
        ) => ['version-comparison', pageId, version1Id, version2Id, format],
        UNPUBLISHED_CHANGES: (pageId: number | null) => ['unpublished-changes', pageId],
        // Prefix base: section mutations that change a page's draft must refresh
        // the publish-state reader (`useUnpublishedChanges`). Page-scoped writers
        // use `UNPUBLISHED_CHANGES(pageId)`; the few that lack a pageId (e.g.
        // permanent section delete) invalidate every page's flag via this prefix.
        UNPUBLISHED_CHANGES_ALL: ['unpublished-changes'],

        // ── Admin section utilities (shared read/write) ───────────────────
        ADMIN_SECTIONS_UNUSED: ['admin', 'sections', 'unused'],
        ADMIN_SECTIONS_REF_CONTAINERS: ['admin', 'sections', 'ref-containers'],
        ADMIN_SECTIONS_PAGES: (sectionIds: number[]) => ['admin', 'sections', 'pages', sectionIds],
        // Per-section detail cache read by `useSectionDetails`, invalidated by
        // the section inspector after edits.
        SECTION_DETAILS: (pageId: number | null, sectionId: number | null) =>
            ['admin', 'sections', 'details', pageId, sectionId],
        // Prefix base: the section details carry the picker option lists (images,
        // videos, groups, data tables, page keywords) read per request, so a
        // writer that changes one of those lists (asset create/rename/delete)
        // refreshes every section's detail at once, as it cannot know which
        // sections use the changed item.
        SECTION_DETAILS_ALL: ['admin', 'sections', 'details'],
        // Context-aware interpolation variable picker (token => label) for the
        // unified `{{` system (issue #56 v2), read by `useInterpolationVariables`.
        // Keyed by context (section|page|action|global) + target id so each
        // surface caches independently. Served fresh (REAL_TIME tier) so a data
        // column added by a later form submission shows up without re-saving.
        INTERPOLATION_VARIABLES: (context: string, id: number | null) =>
            ['admin', 'interpolation', 'variables', context, id],

        // ── Admin lists written from more than one hook ───────────────────
        // Roots only. The key factories of `useGroups`, `useRoles`, `useAssets`,
        // `useScheduledJobs` and `useData` extend these, so a writer in another
        // file (a users mutation changing memberships, the clean-user-data
        // erasure, an asset write refreshing the pickers) invalidates exactly the
        // root its readers subscribe to.
        GROUPS_ALL: ['groups'],
        ROLES_ALL: ['roles'],
        // The permission list says which ones the signed-in person may hand out
        // (`can_assign`), so it is per person like the role items (`can_update`,
        // `can_delete`): `useAclVersionWatcher` marks both roots stale when the
        // person or their roles change.
        PERMISSIONS_ALL: ['permissions'],
        ASSETS_ALL: ['assets'],
        SCHEDULED_JOBS_ALL: ['scheduledJobs'],
        // The calendar view reads its own all-pages list under this root.
        SCHEDULED_JOBS_CALENDAR_ALL: ['scheduledJobsAll'],
        SCHEDULED_JOBS_STATS: ['scheduledJobsStats'],
        ADMIN_DATA_ALL: ['admin', 'data'],
        // The rows of every admin data table (all users / deleted variants).
        ADMIN_DATA_ROWS_ALL: ['admin', 'data', 'rows'],

        // ── Admin cache management (read by useCacheStats/useCacheHealth,
        //    invalidated by the cache + section-utility clear mutations) ─────
        CACHE_STATS: ['cache-stats'],
        CACHE_HEALTH: ['cache-health'],

        // ── Translation workbench ─────────────────────────────────────────
        // Roots only. Readers append language / filters; writers and change
        // notices invalidate the prefix so every open list refreshes.
        TRANSLATIONS_ALL: ['admin-translations'],
        TRANSLATIONS_SUMMARY: ['admin-translations', 'summary'],
        TRANSLATIONS_ENTRIES: (languageId: number) =>
            ['admin-translations', 'entries', languageId] as const,
        TRANSLATIONS_UNPUBLISHED: ['admin-translations', 'unpublished'],

        // ── Static / misc ─────────────────────────────────────────────────
        LANGUAGES: ['languages'],
        PUBLIC_LANGUAGES: ['public-languages'],
        CMS_PREFERENCES: ['admin', 'cms-preferences'],
        LOOKUPS: ['lookups'],
        STYLE_GROUPS: ['style-groups'],
        // Data-access resource types plugins add (read by the roles screen,
        // invalidated when a plugin is installed, enabled, disabled or removed).
        ADMIN_PLUGIN_RESOURCE_TYPES: ['admin-plugin-resource-types'],
        USER_DATA: ['user-data'],
        ADMIN_DATA_QUERY_PREVIEW: ['admin', 'data', 'query-preview'],

        // ── Actions, history, timeline, attention (December 2026) ─────────
        // Roots only. The key factories of `useActions`, `useRevisionHistory`,
        // `useUserTimeline` and `useAttention` extend these, so a writer in
        // another file (a job decision, a restore, a record exclusion) invalidates
        // exactly the root its readers subscribe to.
        ACTIONS_ALL: ['actions'],
        // Revision history of one item (group, role, asset, page access, membership, action).
        REVISION_HISTORY_ALL: ['revision-history'],
        // The participant timeline; every write that adds an event refreshes it.
        USER_TIMELINE_ALL: ['user-timeline'],
        // The Needs attention list and its open count; the `attention` change tag refreshes it live.
        ATTENTION_ALL: ['attention'],
        // The participants the signed-in person manages (the on-behalf picker).
        MANAGED_USERS_ALL: ['managed-users'],
    },
} as const;
