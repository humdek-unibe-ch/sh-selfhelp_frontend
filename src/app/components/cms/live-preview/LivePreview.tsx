/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

/**
 * LivePreview — the full-screen CMS **Live Preview** surface.
 *
 * Opened in a NEW TAB from the page-sections toolbar ("Live preview"), this is
 * the "test the real flow" experience: browse the whole site, side-by-side with
 * the mobile app, and watch a navigation in EITHER pane move the other.
 *
 *   - the WEB pane is rendered **inline** (NOT an iframe) by the real public
 *     renderer (`LivePreviewWebPane` → `DynamicPageClient`) plus the real
 *     website chrome (header menu + in-app theme/language/profile controls +
 *     footer). It reuses the admin shell's providers + React Query cache, so it
 *     is cheap in dev (no second app instance) and always available;
 *   - the MOBILE pane is the real `selfhelp-mobile-preview` web image in a
 *     device frame (phone / tablet × portrait / landscape); changing the
 *     device/orientation RESIZES the column via CSS only (no reload);
 *   - FREE NAVIGATION: the mobile one-time code is minted WITHOUT a keyword
 *     scope, so the token may render any page (still GET-only, still the
 *     read-only render allowlist);
 *   - SYNCHRONIZED NAVIGATION: the shell owns the canonical page. In-pane web
 *     links/buttons are intercepted via `PreviewNavigationContext` (no admin
 *     navigation); the mobile frame runs the `@selfhelp/shared` postMessage
 *     bridge and reports its navigations. Either source updates the canonical
 *     keyword → the web pane re-renders + the mobile frame gets a SOFT navigate
 *     command (no reload), with a per-frame "expected keyword" loop guard;
 *   - the canonical keyword + public path are mirrored into the shell address
 *     bar (`/admin/preview/<keyword>?path=/…`, history API only) so a reload
 *     keeps parameterized `route_params` (record_id, …) and the URL stays
 *     shareable — in BOTH directions (web and mobile navigation);
 *   - the Draft toggle drives the shared `PreviewModeContext` (which the inline
 *     web reads) AND re-mints the mobile pane. Language is changed IN-APP from
 *     each pane's own controls (web header selector / mobile profile), not the
 *     toolbar.
 *
 * This component is the ORCHESTRATION shell: it owns the canonical preview state
 * (current page, draft, device/orientation, reload keys) and composes the
 * presentational `LivePreviewToolbar` + `LivePreviewStage` with the behaviour
 * hooks (`useMobilePreviewAvailability`, `useMobilePreviewSession`,
 * `usePreviewPreferenceSync`, `usePreviewNavigationSync`,
 * `usePreviewUrlMirror`). The mobile iframe stays mounted across browser-tab
 * visibility changes; intentional fresh-code remounts are owned by
 * `useMobilePreviewSession`.
 *
 * Gated by the `admin.mobile_preview.read` permission (server-checked in the
 * route, client-checked for the editor entry point). The admin JWT never
 * reaches the mobile iframe — only the opaque one-time code does.
 *
 * @module components/cms/live-preview/LivePreview
 */

import { isOnAnyMobileMenu } from '@selfhelp/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Text, useMantineColorScheme } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { IconAlertTriangle } from '@tabler/icons-react';
import { REACT_QUERY_CONFIG } from '../../../../config/react-query.config';
import { API_CONFIG } from '../../../../config/api.config';
import { PageApi } from '../../../../api/page.api';
import { warmEditorRoute } from '../../../../api/live-preview.api';
import { useAppNavigation } from '../../../../hooks/useAppNavigation';
import { usePublicLanguages } from '../../../../hooks/useLanguages';
import { useLanguageContext } from '../../contexts/LanguageContext';
import { usePreviewMode } from '../../contexts/PreviewModeContext';
import {
    buildMobilePreviewUrl,
    isAbsolutePreviewOrigin,
    type TPreviewModalMode,
} from '../pages/mobile-preview/mobilePreviewUrl';
import { computeFrameLayout, LIVE_PREVIEW_STAGE_PADDING } from './livePreviewLayout';
import { useLivePreviewToolbarStore } from '../../../store/livePreview.store';
import { LivePreviewToolbar } from './LivePreviewToolbar';
import { LivePreviewStage } from './LivePreviewStage';
import { useMobilePreviewAvailability } from './hooks/useMobilePreviewAvailability';
import { useMobilePreviewSession } from './hooks/useMobilePreviewSession';
import { usePreviewPreferenceSync } from './hooks/usePreviewPreferenceSync';
import { usePreviewNavigationSync } from './hooks/usePreviewNavigationSync';
import { usePreviewUrlMirror } from './hooks/usePreviewUrlMirror';
import { normalizePreviewPath, pathForMobilePreviewSync } from './utils/previewPath';
import {
    formatPreviewResolveFailure,
    resolvePreviewPathWithRace,
    shouldReportMobileSyncFailure,
    type IPreviewResolveFailure,
} from './utils/previewResolve';
import { previewDiagLog } from '../../../../utils/preview-diag';

/**
 * localStorage flag: the live preview defaults to DRAFT only the FIRST time it
 * is ever opened in a browser. After that the user's saved choice (the
 * `sh_preview` cookie) wins, so a deliberate "published" preview is no longer
 * reset to draft on every reload.
 */
const LIVE_PREVIEW_DRAFT_DEFAULTED_KEY = 'sh:live-preview:draft-defaulted';

export interface ILivePreviewProps {
    /** Keyword of the page the preview is launched on (initial route). */
    keyword: string;
    /**
     * Public CMS path from `?path=` (e.g. `/team-members/4`). Required to
     * hydrate parameterized pages after reload — keyword alone has no record id.
     */
    initialPath?: string;
    /**
     * Optional modal-presentation override forwarded to the mobile app. Omit for
     * the default (`auto` — off-menu pages open as a modal over home); pass `on`
     * / `off` to force. Surfaced via the route's `?modal=` query.
     */
    modal?: TPreviewModalMode;
}

export function LivePreview({ keyword, initialPath, modal }: ILivePreviewProps) {
    const router = useRouter();
    const explicitOrigin = process.env.NEXT_PUBLIC_MOBILE_PREVIEW_ORIGIN ?? null;
    const isDev = process.env.NODE_ENV !== 'production';

    // Diagnostics: mark when the Live Preview shell mounts/unmounts so the
    // browser timeline can be lined up against the server `auth-events` stream
    // counts (does opening/closing preview correlate with SSE pile-up?).
    // No-op unless NEXT_PUBLIC_PREVIEW_DIAG=1.
    useEffect(() => {
        previewDiagLog('live-preview', 'shell mount');
        return () => previewDiagLog('live-preview', 'shell unmount');
    }, []);

    const { languages, isLoading: languagesLoading } = usePublicLanguages();

    // Draft / published is owned by the shared PreviewModeContext (the same one
    // the inline web pane + public site read). The toolbar switch toggles it and
    // the mobile mint binds it; `togglePreviewMode` also writes the `sh_preview`
    // cookie so a manual reload keeps the choice.
    const { isPreviewMode, togglePreviewMode } = usePreviewMode();
    const draft = isPreviewMode;

    // Shared theme + language for cross-pane sync. These are the SAME Mantine +
    // LanguageContext the inline web pane uses (its header ThemeToggle /
    // LanguageSelector drive them), so READING them mirrors the web pane and
    // WRITING them re-renders it; the shell relays both to the mobile iframe.
    const { colorScheme, setColorScheme } = useMantineColorScheme();
    const { currentLanguageId, languages: ctxLanguages } = useLanguageContext();
    const queryClient = useQueryClient();

    // Menu-builder membership drives on/off-menu modal presentation for mobile preview.
    const { routes: navRoutes, navigation, isLoading: navLoading } = useAppNavigation();
    const isOnMenu = useMemo(() => {
        const page = navRoutes.find((p) => p.keyword === keyword);
        if (!page || page.is_headless || !navigation) {
            return false;
        }
        const pageId = page.id_pages ?? page.id;
        if (pageId == null) {
            return false;
        }
        return isOnAnyMobileMenu(navigation.menus, pageId);
    }, [navRoutes, navigation, keyword]);
    const effectiveModal: TPreviewModalMode = useMemo(() => {
        if (modal) return modal; // explicit route override (?modal=) wins
        if (navLoading || navRoutes.length === 0) return 'auto'; // let the app fall back
        return isOnMenu ? 'off' : 'on';
    }, [modal, navLoading, navRoutes.length, isOnMenu]);

    // Device / orientation / mobile-pane visibility persist across a reload of
    // the preview tab (see `livePreview.store`), so the chosen layout survives a
    // refresh instead of resetting to phone / portrait / shown.
    const device = useLivePreviewToolbarStore((s) => s.device);
    const setDevice = useLivePreviewToolbarStore((s) => s.setDevice);
    const orientation = useLivePreviewToolbarStore((s) => s.orientation);
    const setOrientation = useLivePreviewToolbarStore((s) => s.setOrientation);
    const showMobile = useLivePreviewToolbarStore((s) => s.showMobile);
    const setShowMobile = useLivePreviewToolbarStore((s) => s.setShowMobile);

    // Bumping the web reload key remounts the inline web pane (a hard refresh);
    // the mobile iframe's own remount lifecycle lives in `useMobilePreviewSession`.
    const [webReloadKey, setWebReloadKey] = useState(0);
    // The shell owns the canonical preview page. `currentKeyword` follows the
    // user's navigation in EITHER pane; `mobileLoadKeyword` is the keyword the
    // mobile frame last (re)loaded with — it only changes on a reload so soft
    // sync navigation never remounts the frame.
    const [currentKeyword, setCurrentKeyword] = useState<string | null>(keyword);
    const [mobileLoadKeyword, setMobileLoadKeyword] = useState<string | null>(keyword);
    const [previewPath, setPreviewPath] = useState<string | null>(
        initialPath ? normalizePreviewPath(initialPath) : null,
    );
    const [previewRouteParams, setPreviewRouteParams] = useState<Record<string, string>>({});
    const [previewResolveError, setPreviewResolveError] = useState<IPreviewResolveFailure | null>(
        null,
    );
    const [previewResolving, setPreviewResolving] = useState(false);

    const mobileIframeRef = useRef<HTMLIFrameElement>(null);
    const currentKeywordRef = useRef<string | null>(keyword);
    const previewPathRef = useRef<string | null>(
        initialPath ? normalizePreviewPath(initialPath) : null,
    );
    const previewRouteParamsRef = useRef<Record<string, string>>({});
    const initialPathHydratedRef = useRef(false);
    const resolveRequestIdRef = useRef(0);
    useEffect(() => {
        currentKeywordRef.current = currentKeyword;
    }, [currentKeyword]);

    useEffect(() => {
        previewRouteParamsRef.current = previewRouteParams;
    }, [previewRouteParams]);

    // Default the preview to DRAFT the FIRST time it is ever opened (parity with
    // the old default), then RESPECT the user's saved choice. The `sh_preview`
    // cookie already persists draft across reloads, so forcing it on every open
    // would reset a deliberate "published" preview on refresh — the localStorage
    // flag makes the default a one-time thing.
    const draftDefaultedRef = useRef(false);
    useEffect(() => {
        if (draftDefaultedRef.current) return;
        draftDefaultedRef.current = true;
        if (typeof window === 'undefined') return;
        if (window.localStorage.getItem(LIVE_PREVIEW_DRAFT_DEFAULTED_KEY)) return;
        window.localStorage.setItem(LIVE_PREVIEW_DRAFT_DEFAULTED_KEY, '1');
        if (!isPreviewMode) togglePreviewMode();
    }, [isPreviewMode, togglePreviewMode]);

    const { ref: bodyRef, width: bodyWidth, height: bodyHeight } = useElementSize<HTMLDivElement>();

    // The mobile iframe is minted in — and bound to — the WEB pane's current
    // language. When the web header language selector changes it, the mint key
    // changes and the iframe cleanly REMOUNTS at the new language. Language is thus
    // driven one-way (web → mobile) by a remount, NOT a live postMessage sync: the
    // latter had to call the mobile's token-rotating, query-invalidating
    // `setLanguage`, which under the cross-frame echo looped into an invalidation
    // storm (the symptom: flooded console + an empty drawer/tab menu).
    const selectedLanguageId = currentLanguageId ?? languages[0]?.id ?? null;
    const locale = useMemo(
        () =>
            ctxLanguages.find((lang) => lang.id === selectedLanguageId)?.locale ??
            languages.find((lang) => lang.id === selectedLanguageId)?.locale ??
            null,
        [ctxLanguages, languages, selectedLanguageId],
    );

    // --- availability probe (React Query owns the state) -----------------------
    const { availability, previewOrigin, devOrigin, versionInfo, refetch } =
        useMobilePreviewAvailability({ explicitOrigin, isDev });

    // Keep the mobile app mounted while this Live Preview surface remains open.
    // Browsers already throttle background tabs, and destroying the iframe on
    // every tab switch loses navigation, scroll, and transient form/plugin state.
    // Editors can still release it explicitly with the Mobile toolbar toggle.
    const previewActive = availability === 'available';

    // Origins for the mobile bridge: the shell's own origin (handed to the mobile
    // frame so it can post back), and the origin we trust mobile messages from.
    const parentOrigin = typeof window !== 'undefined' ? window.location.origin : null;
    const mobileMessageOrigin = useMemo(() => {
        if (typeof window === 'undefined') return null;
        if (!isAbsolutePreviewOrigin(previewOrigin)) return window.location.origin;
        try {
            return new URL(previewOrigin).origin;
        } catch {
            return window.location.origin;
        }
    }, [previewOrigin]);

    // --- mobile session: mint (keyword-less → free navigation) + remount --------
    const { code, mintError, mintPending, mobileMounted, reloadMobileFresh } =
        useMobilePreviewSession({
            previewActive,
            languagesLoading,
            languagesCount: languages.length,
            selectedLanguageId,
            draft,
            previewOrigin,
            currentKeywordRef,
            setMobileLoadKeyword,
        });

    // --- cross-pane theme sync + synchronized navigation -----------------------
    const { sendPreferencesMobile, currentPrefsRef } = usePreviewPreferenceSync({
        previewActive,
        colorScheme,
        setColorScheme,
        mobileMessageOrigin,
        mobileIframeRef,
    });

    /** Authoritative resolve: backend `/pages/resolve` owns keyword + route_params. */
    const applyResolvedPreviewPath = useCallback(
        async (
            rawPath: string,
            options?: { reportError?: boolean; softMobileSync?: boolean },
        ): Promise<{
            keyword: string;
            path: string;
            routeParams: Record<string, string>;
        } | null> => {
            const reportError = options?.reportError !== false;
            const softMobileSync = options?.softMobileSync === true;
            const requestId = ++resolveRequestIdRef.current;
            setPreviewResolving(true);
            const outcome = await resolvePreviewPathWithRace({
                path: rawPath,
                languageId: currentLanguageId ?? undefined,
                preview: draft,
                requestId,
                isCurrent: (id) => id === resolveRequestIdRef.current,
                resolvePageByPath: PageApi.resolvePageByPath,
            });

            if (outcome.status === 'stale') {
                return null;
            }

            if (requestId === resolveRequestIdRef.current) {
                setPreviewResolving(false);
            }

            if (outcome.status === 'error') {
                // Soft mobile sync: suppress only proven-benign Expo underlay 404s.
                // Real multi-segment CMS failures and non-404 errors are reported.
                const shouldReport = softMobileSync
                    ? shouldReportMobileSyncFailure(outcome.failure)
                    : reportError;
                if (shouldReport) {
                    // Keep the last successful page visible, but surface the failure
                    // so stale content is never presented as the newly requested path.
                    setPreviewResolveError(outcome.failure);
                }
                return null;
            }

            const { keyword: nextKeyword, path, routeParams } = outcome.value;
            setPreviewResolveError(null);
            const sameKeyword = nextKeyword === currentKeywordRef.current;
            const samePath = path === previewPathRef.current;
            if (sameKeyword && samePath) {
                previewRouteParamsRef.current = routeParams;
                setPreviewRouteParams(routeParams);
                return { keyword: nextKeyword, path, routeParams };
            }
            currentKeywordRef.current = nextKeyword;
            previewPathRef.current = path;
            previewRouteParamsRef.current = routeParams;
            setCurrentKeyword(nextKeyword);
            setPreviewPath(path);
            setPreviewRouteParams(routeParams);
            return { keyword: nextKeyword, path, routeParams };
        },
        [currentLanguageId, draft],
    );

    /**
     * Soft-sync path for the mobile frame. Only include a public path when the
     * match carried route params — otherwise mobile must navigate by keyword
     * (menu/modal rules). Sending every nested static URL as `path` forced
     * `navigateToResolvedPath` and broke Live Preview sync.
     */
    const onMobileNavigated = useCallback(
        async (kw: string | null, path?: string | null) => {
            if (path) {
                // Soft mobile sync: Expo underlays can 404; multi-segment CMS
                // paths and non-404 failures are still reported to the operator.
                const resolved = await applyResolvedPreviewPath(path, {
                    softMobileSync: true,
                });
                if (resolved) {
                    return;
                }
                // Path was not a public CMS URL (Expo route, modal underlay, …)
                // — fall through to keyword sync when the failure was suppressed.
            }
            if (kw === currentKeywordRef.current) {
                return;
            }
            currentKeywordRef.current = kw;
            previewPathRef.current = null;
            previewRouteParamsRef.current = {};
            setCurrentKeyword(kw);
            setPreviewPath(null);
            setPreviewRouteParams({});
        },
        [applyResolvedPreviewPath],
    );

    const { sendNavigateMobile } = usePreviewNavigationSync({
        previewActive,
        mobileMessageOrigin,
        mobileIframeRef,
        currentKeywordRef,
        currentPrefsRef,
        previewPathRef,
        sendPreferencesMobile,
        onMobileNavigated,
    });

    const handleWebNavigate = useCallback(
        (path: string) => {
            void (async () => {
                const resolved = await applyResolvedPreviewPath(path);
                if (!resolved) {
                    return;
                }
                sendNavigateMobile(
                    resolved.keyword,
                    pathForMobilePreviewSync(resolved.path, resolved.routeParams),
                );
            })();
        },
        [applyResolvedPreviewPath, sendNavigateMobile],
    );

    // Hydrate parameterized pages from `?path=` so reload keeps record_id etc.
    useEffect(() => {
        if (!initialPath || initialPathHydratedRef.current) return;
        initialPathHydratedRef.current = true;
        void (async () => {
            const resolved = await applyResolvedPreviewPath(initialPath);
            if (!resolved) return;
            sendNavigateMobile(
                resolved.keyword,
                pathForMobilePreviewSync(resolved.path, resolved.routeParams),
            );
        })();
    }, [initialPath, applyResolvedPreviewPath, sendNavigateMobile]);

    // Mirror keyword + public path into the shell address bar (history only).
    usePreviewUrlMirror(currentKeyword, previewPath);

    // Device / orientation are NOT in the URL: the iframe is sized to the device
    // and the app renders responsively, so rotating/resizing never reloads it.
    const mobileUrl = useMemo(() => {
        if (!code) return null;
        return buildMobilePreviewUrl({
            origin: previewOrigin,
            code,
            keyword: mobileLoadKeyword,
            language: locale,
            frame: false,
            banner: false,
            hideDebugPanel: false,
            draft,
            modal: effectiveModal,
            backendUrl: devOrigin ? API_CONFIG.BACKEND_URL : undefined,
            // Activate the mobile bridge so it reports navigations + accepts soft
            // "navigate to keyword" commands from this shell.
            previewShell: true,
            parentOrigin,
        });
    }, [code, previewOrigin, mobileLoadKeyword, locale, draft, effectiveModal, devOrigin, parentOrigin]);

    // The "open in new tab" link uses the CURRENT page on the real public site.
    const webOpenUrl = useMemo(() => {
        if (previewPath && previewPath !== '/') {
            return previewPath;
        }
        const kw = currentKeyword?.trim() ? currentKeyword.trim().replace(/^\/+/, '') : '';
        return kw === '' ? '/' : `/${kw}`;
    }, [currentKeyword, previewPath]);

    // Size the device frame to the stage's REAL inner slot so the bezel sits
    // inside the same 16px inset as the web pane (and never escapes its column):
    //   - `useElementSize` reports the body's padding-INCLUSIVE size, so subtract
    //     the stage padding on both axes (`bodyPadding`), and
    //   - subtract the bezel's own chrome (`frameChromeHeight`, the dark frame
    //     padding top + bottom) so the bezel + screen shrink to FIT rather than
    //     overflow — i.e. the device bottom (incl. the mobile tab bar) is never
    //     clipped and the top/bottom margins match the web pane.
    const bezelPadding = device === 'phone' ? 10 : 12;
    const frameChromeHeight = bezelPadding * 2;
    const bodyPadding = LIVE_PREVIEW_STAGE_PADDING * 2;
    const frame = useMemo(
        () =>
            computeFrameLayout({
                device,
                orientation,
                availableWidth: bodyWidth - bodyPadding,
                availableHeight: bodyHeight - bodyPadding - frameChromeHeight,
                // The inline web pane always shares the row, so cap the mobile
                // device frame to roughly half the body width.
                maxWidthRatio: 0.5,
            }),
        [device, orientation, bodyWidth, bodyHeight, bodyPadding, frameChromeHeight],
    );

    const handleReloadMobile = reloadMobileFresh;
    const handleRefresh = useCallback(() => {
        // The web pane renders cached page content, so a remount alone replays the
        // cache. Invalidate the page-content cache first (same key the editor's own
        // mutations use) so the remounted pane refetches, then clean-remount the
        // mobile frame at the current page with a fresh mint.
        void queryClient.invalidateQueries({
            queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_BY_KEYWORD_ALL,
        });
        setWebReloadKey((k) => k + 1);
        reloadMobileFresh();
    }, [queryClient, reloadMobileFresh]);
    const handleToggleMobile = useCallback(
        (checked: boolean) => {
            if (checked) reloadMobileFresh();
            setShowMobile(checked);
        },
        [reloadMobileFresh, setShowMobile],
    );

    // Back-to-editor targets the page you are CURRENTLY viewing — synced
    // navigation can move the preview off the launch keyword.
    const editorKeyword = (currentKeyword?.trim()?.replace(/^\/+/, '') || keyword) || 'home';
    const editorHref = `/admin/pages/${encodeURIComponent(editorKeyword)}`;
    // PRODUCTION: prefetch the editor route's RSC payload so the return is
    // instant. (`router.prefetch` is intentionally a no-op in dev.)
    useEffect(() => {
        router.prefetch(editorHref);
    }, [editorHref, router]);
    // DEVELOPMENT: Turbopack compiles a route on its FIRST request, so the cold
    // "back to editor" pays a one-time multi-second compile. Warm it ONCE in the
    // background while previewing (the editor is one catch-all module, so any
    // keyword warms it). Best-effort same-origin GET; errors ignored.
    const editorWarmedRef = useRef(false);
    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return undefined;
        if (editorWarmedRef.current) return undefined;
        editorWarmedRef.current = true;
        const controller = new AbortController();
        void warmEditorRoute(editorHref, { signal: controller.signal }).catch(() => {});
        return () => controller.abort();
    }, [editorHref]);

    return (
        <Box style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
            <LivePreviewToolbar
                onBack={() => router.push(editorHref)}
                currentKeyword={currentKeyword}
                versionInfo={versionInfo}
                devOrigin={devOrigin}
                showMobile={showMobile}
                onToggleMobile={handleToggleMobile}
                draft={draft}
                onToggleDraft={() => togglePreviewMode()}
                onRefresh={handleRefresh}
                refreshing={mintPending || previewResolving}
                webOpenUrl={webOpenUrl}
                availability={availability}
                device={device}
                onDeviceChange={setDevice}
                orientation={orientation}
                onOrientationChange={setOrientation}
                onReloadMobile={handleReloadMobile}
            />
            {previewResolveError ? (
                <Alert
                    icon={<IconAlertTriangle size="1rem" />}
                    color="orange"
                    title="Preview path could not be resolved"
                    withCloseButton
                    onClose={() => setPreviewResolveError(null)}
                    mx="md"
                    mt="xs"
                    role="alert"
                >
                    <Text size="sm">{formatPreviewResolveFailure(previewResolveError)}</Text>
                    {currentKeyword ? (
                        <Text size="xs" c="dimmed" mt={4}>
                            Still showing last successful page:{' '}
                            <Text span fw={600}>
                                {currentKeyword}
                            </Text>
                            {previewPath ? ` (${previewPath})` : ''}.
                        </Text>
                    ) : null}
                </Alert>
            ) : null}
            <LivePreviewStage
                bodyRef={bodyRef}
                web={{
                    webReloadKey,
                    keyword: currentKeyword,
                    path: previewPath,
                    routeParams: previewRouteParams,
                    onNavigate: handleWebNavigate,
                }}
                showMobile={showMobile}
                mobile={{
                    availability,
                    previewOrigin,
                    isDev,
                    onRetryAvailability: refetch,
                    frame,
                    bezelPadding,
                    device,
                    mobileUrl,
                    mobileMounted,
                    previewActive,
                    mobileIframeRef,
                    mintError,
                    onReloadMobile: handleReloadMobile,
                    mintPending,
                }}
            />
        </Box>
    );
}
