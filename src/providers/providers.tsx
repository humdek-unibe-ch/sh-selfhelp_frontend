/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

/**
 * `ClientProviders` — the root client boundary for the app.
 *
 * Wraps every page with:
 *   - `QueryClientProvider` (shared instance from `getQueryClient()` so
 *     `HydrationBoundary` actually delivers the server-seeded cache),
 *   - `MantineProvider` + `Notifications` wired to the cookie-backed
 *     color-scheme manager (no flash on dark mode),
 *   - `NuqsAdapter` for URL-synced state,
 *   - `LanguageProvider` + `PreviewModeProvider` (cookie-driven SSR seed),
 *   - `RefineWrapper`, which forces Refine to share the same `QueryClient`
 *     via `reactQuery.clientConfig` instead of spinning up a nested one.
 *
 * Render is intentionally never gated on a "ready" flag — that defeats SSR.
 * SSR-safe initial state is supplied by the parent `ServerProviders`.
 */

if (process.env.NODE_ENV === 'development') {
    void import('../utils/performance-monitor.utils').then(({ enableProfiling }) => {
        enableProfiling();
        // eslint-disable-next-line no-console -- dev-only one-time notice when the performance monitor activates
        console.log('[Performance Monitor] React DevTools profiling enabled automatically in development');
    });
}

import { MantineProvider ,type  MantineColorScheme } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { Refine } from '@refinedev/core';
import appRouter from '@refinedev/nextjs-router';
import dataProvider from '@refinedev/simple-rest';
import { API_CONFIG } from '../config/api.config';
import { QueryClientProvider, HydrationBoundary, type DehydratedState ,type  QueryClient } from '@tanstack/react-query';

import { useAppNavigation } from '../hooks/useAppNavigation';
import { usePathname } from 'next/navigation';
import { authProvider } from './auth.provider';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { LanguageProvider } from '../app/components/contexts/LanguageContext';
import { PreviewModeProvider } from '../app/components/contexts/PreviewModeContext';
import { PluginsProvider } from '../app/components/frontend/plugin-runtime';
import { theme } from '../../theme';

import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { cookieColorSchemeManager } from '../utils/cookie-color-scheme-manager';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { useAclVersionWatcher } from '../hooks/useAclVersionWatcher';
import { useAclEventStream } from '../hooks/useAclEventStream';
import { useAuthBroadcastSync } from '../hooks/useAuthBroadcastSync';
// Evaluated for its side effect: the unsaved-changes guard must listen for `popstate` before the app router does.
import '../hooks/useUnsavedChangesGuard';
import { useAdminPluginsRealtime } from '../app/components/cms/plugins/hooks/useAdminPluginsRealtime';
import type { ILanguage } from '../types/responses/admin/languages.types';
import { getQueryClient } from './query-client';

import { ImpersonationBanner } from '../app/components/shared/common/ImpersonationBanner';
import { ColorSchemePersist } from '../app/components/shared/common/ColorSchemePersist';

const subscribeToEmbeddingState = () => () => {};

function getEmbeddingSnapshot(): boolean {
    try {
        return window.self !== window.top;
    } catch {
        return true;
    }
}

function getServerEmbeddingSnapshot(): boolean {
    return false;
}

function RefineWrapper({
    children,
    queryClient,
}: {
    children: React.ReactNode;
    queryClient: QueryClient;
}) {
    const pathname = usePathname();
    const isAdmin = pathname?.startsWith('/admin');
    const { resources } = useAppNavigation({ isAdmin });

    // Surgical nav invalidation: whenever the server rotates `acl_version`
    // on the user payload, drop the frontend-pages cache.
    useAclVersionWatcher();

    // Real-time push from Symfony (`/auth/events` SSE proxied through the
    // BFF). On `acl-changed` we invalidate `user-data`; the refetch picks
    // up the new `acl_version` and `useAclVersionWatcher` cascades the
    // navigation/admin/page caches. Net effect: an async backend job that
    // grants the user a new page surfaces in the menu within ~1 RTT,
    // without requiring a click.
    useAclEventStream();

    // Cross-tab auth sync: a login/logout in one tab of this browser is
    // reflected in the others immediately (shared httpOnly cookies, so the
    // siblings are already logged in/out — this just makes them NOTICE without
    // waiting for the next 401). Scoped to one browser; never crosses devices.
    useAuthBroadcastSync();

    // Real-time push from Symfony for the admin plugin manager
    // (`/plugins/events` SSE proxied through the BFF). On plugin
    // lifecycle / operation-progress events we invalidate the
    // `admin-plugins`, `admin-plugin-operations`, and `plugins-manifest`
    // React Query caches so the UI reacts to background workers without
    // polling. Users without `admin.plugins.manage` receive zero topics
    // and the BFF returns 204, so the hook is free for non-admins.
    useAdminPluginsRealtime();

    // Important: do NOT block rendering on `isLoading`. The navigation query
    // is prefetched on the server when SSR is enabled, and the tree below
    // does not depend on navigation being resolved before first paint.

    return (
        <Refine
            routerProvider={appRouter}
            dataProvider={dataProvider(API_CONFIG.BASE_URL)}
            authProvider={authProvider}
            resources={resources}
            options={{
                syncWithLocation: true,
                warnWhenUnsavedChanges: true,
                disableTelemetry: true,
                // Force Refine to share our `QueryClient`. Without this it
                // would spin up its own and nested `QueryClientProvider`s
                // would shadow our SSR-seeded cache, so `useUserData` etc.
                // would all refetch on mount.
                reactQuery: {
                    clientConfig: queryClient,
                },
            }}
        >
            {children}
        </Refine>
    );
}

interface IClientProvidersProps {
    children: React.ReactNode;
    /** Optional dehydrated state piped from a Server Component. */
    dehydratedState?: DehydratedState;
    /** Initial language id resolved from `sh_lang` cookie on the server. */
    initialLanguageId?: number;
    /**
     * Public languages resolved on the server. Threaded through to
     * `LanguageProvider` so the first client paint renders the language
     * selector + default locale without waiting on a client fetch.
     */
    initialLanguages?: ILanguage[];
    /**
     * Preview flag resolved from the `sh_preview` cookie on the server.
     * `PreviewModeProvider` uses it to seed `isPreviewMode` so SSR and
     * first client render agree.
     */
    initialPreviewMode?: boolean;
    /**
     * Color scheme resolved from the `sh_color_scheme` cookie on the
     * server. Passed to `MantineProvider.defaultColorScheme` so the UI
     * kit starts from the same cookie-backed value as the root `<html>`.
     */
    initialColorScheme?: MantineColorScheme;
}

function ClientProviders({
    children,
    dehydratedState,
    initialLanguageId,
    initialLanguages,
    initialPreviewMode = false,
    initialColorScheme = 'auto',
}: IClientProvidersProps) {
    // `useState` pins the client for the component lifetime so StrictMode's
    // double-invoke can't replace it. `getQueryClient()` itself returns a
    // per-request client on the server and a long-lived one on the browser.
    const [queryClient] = useState(() => getQueryClient());

    // Stateless; memoise to keep MantineProvider's reference stable.
    const colorSchemeManager = useMemo(() => cookieColorSchemeManager(), []);

    // Suppress dev-only tooling (React Query devtools) when this app is rendered
    // inside an iframe — e.g. the CMS Live Preview web pane. Without this the host
    // page AND the embedded page each render a devtools button, so the user sees
    // the panel twice. The server snapshot stays false for hydration; React then
    // reads the real browser embedding state without an effect-driven cascade.
    const isEmbedded = useSyncExternalStore(
        subscribeToEmbeddingState,
        getEmbeddingSnapshot,
        getServerEmbeddingSnapshot,
    );

    return (
        <NuqsAdapter>
            <QueryClientProvider client={queryClient}>
                <HydrationBoundary state={dehydratedState}>
                    <MantineProvider
                        defaultColorScheme={initialColorScheme}
                        colorSchemeManager={colorSchemeManager}
                        theme={theme}
                    >
                        <Notifications />
                        {/*
                          Persists the color-scheme cookie on the first visit so
                          the choice is initialised (Mantine otherwise only
                          writes it when the user explicitly changes the scheme).
                        */}
                        <ColorSchemePersist />
                        {/*
                          Mounted at the root client boundary on purpose:
                          impersonation is most often used to debug what
                          a real user sees on the *public* website, so the
                          banner has to render outside the admin shell
                          too. It self-hides when not impersonating
                          (returns null), so the cost on every other page
                          is one cheap Zustand subscription.
                        */}
                        <ImpersonationBanner />
                        <LanguageProvider
                            initialLanguageId={initialLanguageId}
                            initialLanguages={initialLanguages}
                        >
                            <PreviewModeProvider initialPreviewMode={initialPreviewMode}>
                                <PluginsProvider>
                                    <RefineWrapper queryClient={queryClient}>{children}</RefineWrapper>
                                </PluginsProvider>
                            </PreviewModeProvider>
                        </LanguageProvider>
                    </MantineProvider>
                    {/* {!isEmbedded && (
                        <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
                    )} */}
                </HydrationBoundary>
            </QueryClientProvider>
        </NuqsAdapter>
    );
}

export { ClientProviders };
