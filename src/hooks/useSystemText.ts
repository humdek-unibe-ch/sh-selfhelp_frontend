/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * System texts of the web audience: the built-in visitor labels in the visitor's language.
 *
 * Loaded once per language (`GET /texts/web`, prefetched by the slug layout) and kept until the
 * `texts` sync tag marks it stale. Until the answer arrives, and outside a `LanguageProvider`,
 * every key resolves to the generated English default.
 *
 * @module hooks/useSystemText
 */

import { useCallback, useContext } from 'react';
import { QueryClient, QueryClientContext, useQuery } from '@tanstack/react-query';
import { resolveSystemText, type TWebSystemTextKey } from '@selfhelp/shared';
import { getSystemTexts } from '../api/frontend/texts.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import { useOptionalLanguageContext } from '../app/components/contexts/language-context';

/** Used only by a render outside any `QueryClientProvider`, where the query never runs. */
let isolatedQueryClient: QueryClient | null = null;

/** The texts map of the current language, `undefined` until it is loaded. */
export function useSystemTexts(): Record<string, string> | undefined {
    const languageId = useOptionalLanguageContext()?.currentLanguageId ?? 0;
    const contextClient = useContext(QueryClientContext);
    const queryClient = contextClient ?? (isolatedQueryClient ??= new QueryClient());
    const { data } = useQuery(
        {
            queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SYSTEM_TEXTS(languageId),
            queryFn: () => getSystemTexts('web', languageId),
            enabled: languageId > 0 && contextClient !== undefined,
            staleTime: Infinity,
        },
        queryClient,
    );
    return data?.texts;
}

/** `t(key, params)`: the text of a web system text key, placeholders filled. */
export type TSystemText = (key: TWebSystemTextKey, params?: Record<string, string | number>) => string;

/** `t(key, params)` over the texts of the current language; helpers outside a component take it as a parameter. */
export function useSystemText(): TSystemText {
    const texts = useSystemTexts();
    return useCallback(
        (key: TWebSystemTextKey, params?: Record<string, string | number>) => resolveSystemText(texts, key, params),
        [texts],
    );
}
