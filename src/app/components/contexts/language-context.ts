/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { createContext, useContext } from 'react';
import { type ILanguage } from '../../../types/responses/admin/languages.types';

/** The value `LanguageProvider` (`LanguageContext.tsx`) gives its children. */
export interface ILanguageContextValue {
    currentLanguageId: number;
    setCurrentLanguageId: (languageId: number) => void;
    languages: ILanguage[];
    setLanguages: (languages: ILanguage[]) => void;
}

/**
 * The context object, in its own module so a hook that may run outside a provider
 * (`useSystemText`) reads it without importing the provider module.
 */
export const LanguageContext = createContext<ILanguageContextValue | null>(null);

/** The language context, or `null` outside a `LanguageProvider` (isolated component renders). */
export function useOptionalLanguageContext(): ILanguageContextValue | null {
    return useContext(LanguageContext);
}
