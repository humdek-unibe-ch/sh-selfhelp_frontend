/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Admin route-group Server Component layout.
 *
 * Responsibilities (in order):
 *  1. Hard gate: if the httpOnly `sh_auth` cookie is missing OR
 *     `/auth/user-data` returns a definitive "not authenticated" answer
 *     (4xx / empty envelope), redirect to login. A *transient* backend
 *     outage (5xx / network while the manager restarts Symfony for a
 *     plugin/system operation) is NOT a logout — the guard fails open and
 *     lets the shell render so the operator is not bounced mid-operation
 *     (see `requireAdminAccessSSR`).
 *  2. Prefetch the admin pages tree + lookups and dehydrate them into a
 *     `HydrationBoundary` so the navbar / inspector dropdowns render on
 *     first paint instead of flashing empty.
 *  3. Delegate all interactive shell UI to `<AdminShell>` (client component).
 *
 * The client `AdminShell` reads auth from the SSR-hydrated `['user-data']`
 * cache via `useAuthStatus`; it only redirects on mid-session expiry (a 401
 * surfaces as `isAuthenticated === false`). The `['user-data']` cache itself
 * is seeded once by `ServerProviders` — we deliberately do NOT re-seed it
 * here. The `getAuthMeSSR` call below is wrapped in React `cache()`, so it
 * shares its single Symfony round-trip with `ServerProviders`.
 */

import type { Metadata } from 'next';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { REACT_QUERY_CONFIG } from '../../config/react-query.config';
import { getSystemLookupsSSR, getAdminPagesSSR, unwrapSsrList } from '../_lib/server-fetch';
import { requireAdminAccessSSR } from '../_lib/admin-guard';
import { getQueryClient } from '../../providers/query-client';

/**
 * Admin route-group metadata.
 *
 * Overrides the root `title.template` for any admin child so the browser
 * tab clearly shows both the section name and the product brand, e.g.:
 *
 *   Users page         → "Users · Admin · SelfHelp"
 *   Index (no title)   → "Admin · SelfHelp"
 *
 * Individual admin pages only need `export const metadata = { title: 'X' }`
 * — the template below composes the suffix automatically. Prevents the
 * previous "every admin tab just says SelfHelp" problem.
 *
 * `robots` is also hardened here: admin pages should never be indexed even
 * if the middleware is ever bypassed.
 */
export const metadata: Metadata = {
    title: {
        default: 'Admin · SelfHelp',
        template: '%s · Admin · SelfHelp',
    },
    robots: { index: false, follow: false },
};

export default async function AdminRouteLayout({ children }: { children: React.ReactNode }) {
    // Authoritative server-side gate for the whole /admin segment: redirects
    // to login when unauthenticated and to the no-access page when the user
    // lacks `admin.access`. Each `page.tsx` adds its specific section
    // permission via `requireAdminPermission`. `getAuthMeSSR` is
    // `cache()`-wrapped, so this shares its round-trip with `ServerProviders`.
    await requireAdminAccessSSR();

    const queryClient = getQueryClient();
    await Promise.all([
        queryClient
            .prefetchQuery({
                // The navbar's list without deleted pages; the key must equal `useAdminPages`'s.
                queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_PAGES_LIST({}),
                queryFn: async () => {
                    const raw = await getAdminPagesSSR();
                    return unwrapSsrList(raw);
                },
            })
            .catch(() => undefined),
        queryClient
            .prefetchQuery({
                queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.LOOKUPS,
                queryFn: async () => {
                    const raw = await getSystemLookupsSSR();
                    return unwrapSsrList(raw);
                },
                staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.LOOKUPS.staleTime,
            })
            .catch(() => undefined),
    ]);

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            {children}
        </HydrationBoundary>
    );
}
