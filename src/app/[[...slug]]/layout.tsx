/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Slug route layout — Server Component.
 *
 * Runs on every public `/*` request, including the homepage. Responsibilities:
 *   1. Resolve the keyword from the URL params (fallback to the `home` keyword
 *      the backend uses for the landing page).
 *   2. Resolve the active language via `resolveLanguageSSR` (live DB list,
 *      no hardcoded locale→id map).
 *   3. Prefetch navigation + page content on the server and dehydrate them
 *      into a `HydrationBoundary`, so the client renders immediately without
 *      the old two-step nav → id → content waterfall.
 *   4. Use `is_headless` from the prefetched page to decide whether to
 *      render the header + footer. That decision lives on the server so the
 *      shell does not flash on headless pages.
 */

import { QueryClient, dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { REACT_QUERY_CONFIG } from '../../config/react-query.config';
import {
    getFrontendPagesSSR,
    getNavigationSSR,
    getSystemTextsSSR,
    resolvePageByPathSSRCached,
    resolveLanguageSSR,
    resolvePreviewSSR,
    resolveSsrNavigationAuthScope,
    unwrapSsrList,
    extractSsrPage,
} from '../_lib/server-fetch';
import SlugShell from './SlugLayout/SlugShell';
import { WebsiteHeader } from '../components/frontend/layout/header/WebsiteHeader';
import { WebsiteFooter } from '../components/frontend/layout/footer/WebsiteFooter';
import { pathFromSlug } from './slug-routing';
import { stripFormListState } from '../../utils/form-list.utils';

export default async function SlugRouteLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ slug?: string[] }>;
}) {
    const { slug } = await params;
    const path = pathFromSlug(slug);
    const [{ id: languageId }, preview, authScope] = await Promise.all([
        resolveLanguageSSR(),
        resolvePreviewSSR(),
        resolveSsrNavigationAuthScope(),
    ]);

    const queryClient = new QueryClient({
        defaultOptions: REACT_QUERY_CONFIG.DEFAULT_OPTIONS,
    });

    // Prefetch the page content under the SAME cache key the client hook
    // will read (`['page-by-keyword', '__path__', path, languageId, preview]`,
    // i.e. PAGE_BY_PATH). The DB resolver maps the URL path to the page, so the
    // client `usePageContentByPath` mounts the hydrated entry without a refetch.
    // The preview flag is resolved from `sh_preview` on the server, so admins
    // toggling preview mode see a single request per navigation instead of
    // published-then-preview double fetches.
    const [navEnvelope, pageEnvelope, navigationEnvelope] = await Promise.all([
        queryClient.prefetchQuery({
            queryKey: [...REACT_QUERY_CONFIG.QUERY_KEYS.FRONTEND_PAGES(languageId), authScope],
            queryFn: async () => {
                const raw = await getFrontendPagesSSR(languageId);
                // Store the RAW flat pages list (envelope unwrapped). The
                // client-side `useAppNavigation` hook applies its own
                // `transformPageData` via `select` on top of this shape; we
                // deliberately do NOT pre-transform here because `select`
                // must run on both SSR-hydrated and freshly-fetched data to
                // stay consistent.
                const pages = unwrapSsrList(raw);
                return pages;
            },
        }).then(() =>
            queryClient.getQueryData([...REACT_QUERY_CONFIG.QUERY_KEYS.FRONTEND_PAGES(languageId), authScope]),
        ),
        queryClient.prefetchQuery({
            queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_BY_PATH(path, languageId, preview),
            queryFn: async () => {
                const raw = await resolvePageByPathSSRCached(path, languageId, preview);
                // The lists the server rendered travel once, with the page (see
                // `FormListSsrProvider`); the dehydrated payload does not repeat them.
                return stripFormListState(extractSsrPage(raw));
            },
        }).then(() =>
            queryClient.getQueryData(REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_BY_PATH(path, languageId, preview))
        ),
        queryClient.prefetchQuery({
            queryKey: [...REACT_QUERY_CONFIG.QUERY_KEYS.NAVIGATION(languageId), authScope],
            queryFn: async () => getNavigationSSR(languageId),
        }).then(() =>
            queryClient.getQueryData([...REACT_QUERY_CONFIG.QUERY_KEYS.NAVIGATION(languageId), authScope]),
        ),
        // The built-in visitor labels in this language. A failed fetch is not dehydrated, so the
        // client asks again instead of keeping the English defaults.
        queryClient.prefetchQuery({
            queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SYSTEM_TEXTS(languageId),
            queryFn: async () => {
                const texts = await getSystemTextsSSR(languageId);
                if (texts === null) {
                    throw new Error('System texts are not available');
                }
                return texts;
            },
        }),
    ]);

    // Pull is_headless off the page payload so the shell renders without the
    // header/footer flash. Fall back to false when prefetch failed — the
    // client will sort it out once the fetch retries.
    const page = (pageEnvelope as { is_headless?: boolean } | null) ?? null;
    const isHeadless = Boolean(page?.is_headless);

    // Header preset drives the AppShell header height (double presets render
    // two rows). `getNavigationSSR` is request-cached, so the `WebsiteHeader`
    // slot below reuses this same round-trip.
    const navigationForShell = isHeadless ? null : await getNavigationSSR(languageId);
    const headerPreset = navigationForShell?.menus?.web_header?.preset ?? null;
    const initialBranding = navigationForShell?.branding ?? null;

    // Touch navEnvelope so TypeScript doesn't prune the prefetch.
    void navEnvelope;
    void navigationEnvelope;

    const dehydratedState = dehydrate(queryClient);

    // The header is a Server Component that resolves the menu HTML on the
    // server (`getMenuPagesSSR` shares the cached `/pages/language/{id}`
    // round-trip with the prefetch above). Passing it as a slot to the
    // `'use client'` `SlugShell` is what lets the menu items appear in the
    // very first painted frame — no flash, no client-side waterfall.
    return (
        <HydrationBoundary state={dehydratedState}>
            <SlugShell
                isHeadless={isHeadless}
                initialHeaderPreset={headerPreset}
                initialBranding={initialBranding}
                header={!isHeadless ? <WebsiteHeader /> : undefined}
                footer={!isHeadless ? <WebsiteFooter /> : undefined}
            >
                {children}
            </SlugShell>
        </HydrationBoundary>
    );
}

// The slug layout itself has no metadata — each page segment provides its own.
