/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import {
    useContext,
    useState,
    type ReactNode,
    useMemo,
    useCallback,
    useEffect,
    useRef,
} from 'react';
import { type ILanguage } from '../../../types/responses/admin/languages.types';
import { useAuthUser } from '../../../hooks/useUserData';
import { usePublicLanguages } from '../../../hooks/useLanguages';
import { writeBrowserCookie } from '../../../utils/auth.utils';
import { LANG_COOKIE, LONG_LIVED_COOKIE_MAX_AGE } from '../../../config/cookie-names';
import { setRequestLanguageId } from '../../../api/request-language';
import { LanguageContext, type ILanguageContextValue } from './language-context';

/**
 * Language context.
 *
 * Source of truth priority:
 *   1. `initialLanguageId` prop (server → client, resolved by
 *      `resolveLanguageSSR` against the live `/languages` list).
 *   2. Authenticated user's language (via `useAuthUser`), applied once per
 *      user on login or account switch.
 *   3. First public language if the current id is not in the list.
 *
 * Every successful change writes the `sh_lang` cookie so subsequent server
 * renders and middleware see the new value without a round-trip. The
 * language-scoped React Query caches (`['frontend-pages', languageId]` /
 * `['page-by-keyword', keyword, languageId, ...]`) include `languageId` in
 * their key, so a state change automatically routes consumers to a different
 * cache entry — no manual invalidation is needed and adding one inside the
 * state updater triggers a redundant refetch of the *previous* language plus
 * a Strict-Mode-driven double-invalidation that fires the previous-language
 * fetch a second time after it completes.
 *
 * The provider does NOT expose an `isUpdatingLanguage` flag: consumers that
 * need a "loading during language switch" signal use
 * `useIsFetching({ queryKey: ['page-by-keyword'] })` directly from React
 * Query. That removes a redundant source of truth and keeps the flag in sync
 * with the actual network state.
 */
interface ILanguageProviderProps {
    children: ReactNode;
    /**
     * Language id resolved on the server from the `sh_lang` cookie + live
     * languages list. `0` (or missing) means "unknown yet" — the client will
     * fall back to the first public language once `usePublicLanguages`
     * resolves.
     */
    initialLanguageId?: number;
    /**
     * Public languages list resolved by the server layout (hydrated into
     * `['public-languages']`). Passing it here lets the first paint render
     * the real language selector / default without waiting for a client
     * fetch. The `usePublicLanguages` query will still run and overwrite
     * this list once it settles.
     */
    initialLanguages?: ILanguage[];
}

export function LanguageProvider({ children, initialLanguageId, initialLanguages }: ILanguageProviderProps) {
    const { user, isLoading: isAuthLoading } = useAuthUser();
    const { languages: publicLanguages } = usePublicLanguages();

    const [currentLanguageId, setCurrentLanguageIdState] = useState<number>(() => {
        if (initialLanguageId && Number.isFinite(initialLanguageId) && initialLanguageId > 0) {
            return initialLanguageId;
        }
        return 0;
    });

    const [languages, setLanguages] = useState<ILanguage[]>(() =>
        Array.isArray(initialLanguages) ? initialLanguages : []
    );

    // Adopt the fetched public languages once they load. Render-phase update
    // tracking the previous query result (matching the previous effect's
    // [publicLanguages] dependency, including running on mount).
    const [prevPublicLanguages, setPrevPublicLanguages] = useState<unknown>(() => ({}));
    if (prevPublicLanguages !== publicLanguages) {
        setPrevPublicLanguages(publicLanguages);
        if (publicLanguages && publicLanguages.length > 0) {
            setLanguages(publicLanguages);
        }
    }

    const setCurrentLanguageId = useCallback((languageId: number) => {
        // The cookie write is idempotent and safe to run twice; we keep it
        // here (rather than in an effect) so server-rendered subroutes see
        // the new value on the very next request without waiting for a
        // commit. Cache invalidation is intentionally NOT performed: every
        // language-scoped query key already includes `languageId`, so the
        // state change alone routes consumers to the correct cache entry.
        writeBrowserCookie(LANG_COOKIE, String(languageId), LONG_LIVED_COOKIE_MAX_AGE);
        setCurrentLanguageIdState((prev) => (prev === languageId ? prev : languageId));
    }, []);

    // Every visitor request names this language (`language_id`). Set during render, not in an
    // effect: the effects of the children (their first requests) run before the provider's.
    if (typeof window !== 'undefined') {
        setRequestLanguageId(currentLanguageId > 0 ? currentLanguageId : null);
    }

    const lastSyncedUserRef = useRef<number | null>(null);
    useEffect(() => {
        if (isAuthLoading) return;
        if (!user) {
            lastSyncedUserRef.current = null;
            return;
        }
        if (lastSyncedUserRef.current === user.id) return;

        const userLangId =
            typeof user.languageId === 'number' ? user.languageId : parseInt(String(user.languageId), 10);
        if (Number.isFinite(userLangId) && userLangId !== currentLanguageId) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- setCurrentLanguageId performs a deliberate synchronous cookie write for SSR consistency and is guarded by a per-user ref, so this reconciliation must run in an effect.
            setCurrentLanguageId(userLangId);
        }
        lastSyncedUserRef.current = user.id;
    }, [user, isAuthLoading, currentLanguageId, setCurrentLanguageId]);

    useEffect(() => {
        if (user) return;
        if (!languages || languages.length === 0) return;
        if (!languages.some((lang) => lang.id === currentLanguageId)) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- setCurrentLanguageId performs a deliberate synchronous cookie write for SSR consistency, so this no-user fallback must run in an effect.
            setCurrentLanguageId(languages[0].id);
        }
    }, [user, languages, currentLanguageId, setCurrentLanguageId]);

    // The server sets <html lang> only on full renders; keep it in sync on
    // client-side switches (same rule as resolveLanguageSSR: primary subtag).
    useEffect(() => {
        const locale = languages.find((lang) => lang.id === currentLanguageId)?.locale;
        const htmlLang = String(locale || '').split('-')[0];
        if (htmlLang) {
            document.documentElement.lang = htmlLang;
        }
    }, [currentLanguageId, languages]);

    const contextValue = useMemo<ILanguageContextValue>(
        () => ({
            currentLanguageId,
            setCurrentLanguageId,
            languages,
            setLanguages,
        }),
        [currentLanguageId, setCurrentLanguageId, languages]
    );

    return <LanguageContext.Provider value={contextValue}>{children}</LanguageContext.Provider>;
}

export function useLanguageContext(): ILanguageContextValue {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguageContext must be used within a LanguageProvider');
    }
    return context;
}
