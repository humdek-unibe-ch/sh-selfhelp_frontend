/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageProvider } from '../../app/components/contexts/LanguageContext';
import type { ILanguage } from '../../types/responses/admin/languages.types';
import { applySyncTags } from '../../utils/sync-tags.utils';
import { useSystemText } from '../useSystemText';

vi.mock('../useUserData', () => ({
    useAuthUser: () => ({ user: null, isLoading: false }),
}));

const languages = [{ id: 2, locale: 'de-CH', language: 'Deutsch (Schweiz)' }] as unknown as ILanguage[];

vi.mock('../useLanguages', () => ({
    usePublicLanguages: () => ({ languages }),
}));

const getSystemTexts = vi.fn();
vi.mock('../../api/frontend/texts.api', () => ({
    getSystemTexts: (...args: unknown[]) => getSystemTexts(...args),
}));

function Labels() {
    const t = useSystemText();
    return (
        <>
            <span data-testid="add">{t('web.form_list.add')}</span>
            <span data-testid="saving">{t('web.on_behalf.saving_for', { name: 'Anna' })}</span>
        </>
    );
}

function renderWith(queryClient: QueryClient, children: ReactNode) {
    return render(
        <QueryClientProvider client={queryClient}>
            <LanguageProvider initialLanguageId={2} initialLanguages={languages}>
                {children}
            </LanguageProvider>
        </QueryClientProvider>,
    );
}

describe('useSystemText', () => {
    it('default until loaded, server text after, params', async () => {
        let answer: (value: unknown) => void = () => undefined;
        getSystemTexts.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

        renderWith(queryClient, <Labels />);

        expect(screen.getByTestId('add').textContent).toBe('Add entry');
        expect(screen.getByTestId('saving').textContent).toBe('Saving for Anna');
        expect(getSystemTexts).toHaveBeenCalledWith('web', 2);

        answer({
            language_id: 2,
            texts: {
                'web.form_list.add': 'Eintrag hinzufügen',
                'web.on_behalf.saving_for': 'Speichern für {{name}}',
            },
        });

        expect(await screen.findByText('Eintrag hinzufügen')).toBeTruthy();
        expect(screen.getByTestId('saving').textContent).toBe('Speichern für Anna');
    });

    it('the texts tag marks every language stale', async () => {
        getSystemTexts.mockResolvedValue({ language_id: 2, texts: {} });
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        queryClient.setQueryData(['system-texts', 'web', 2], { language_id: 2, texts: {} });

        applySyncTags(queryClient, ['texts']);

        expect(queryClient.getQueryState(['system-texts', 'web', 2])?.isInvalidated).toBe(true);
    });
});
