/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { ILanguage } from '../../../../../../types/responses/admin/languages.types';

const restoreMutate = vi.hoisted(() => vi.fn());

vi.mock('../../../../../../hooks/useLanguages', () => ({
    useRestoreLanguage: () => ({ mutate: restoreMutate, isPending: false }),
}));

import { LanguagesList } from '../LanguagesList';

const defaultLanguage: ILanguage = {
    id: 1,
    locale: 'en',
    language: 'English',
    csvSeparator: ',',
    isDefault: true,
    deleted_at: null,
};

const markedLanguage: ILanguage = {
    id: 3,
    locale: 'fr',
    language: 'Français',
    csvSeparator: ',',
    isDefault: false,
    deleted_at: '2026-12-12T10:00:00+00:00',
};

describe('LanguagesList deleted badge and restore (D267)', () => {
    beforeEach(() => {
        restoreMutate.mockReset();
    });

    it('renders the deleted badge and restore for a marked row', () => {
        renderWithProviders(
            <LanguagesList
                languages={[defaultLanguage, markedLanguage]}
                onEditLanguage={vi.fn()}
                onDeleteLanguage={vi.fn()}
                mayRestore
            />,
        );

        expect(screen.getByTestId('deleted-badge')).toBeInTheDocument();
        expect(screen.getByTestId('restore-button')).toBeInTheDocument();
        // Live default still has edit; the marked row only has Restore (no edit/delete named "Delete language").
        expect(screen.getByRole('button', { name: 'Edit language' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Delete language' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Restore language' })).toBeInTheDocument();
    });

    it('calls restore with the id', async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <LanguagesList
                languages={[defaultLanguage, markedLanguage]}
                onEditLanguage={vi.fn()}
                onDeleteLanguage={vi.fn()}
                mayRestore
            />,
        );

        await user.click(screen.getByTestId('restore-button'));
        expect(restoreMutate).toHaveBeenCalledWith(3);
    });

    it('hides delete on the default language', () => {
        renderWithProviders(
            <LanguagesList
                languages={[defaultLanguage, { ...markedLanguage, deleted_at: null, id: 2, locale: 'de', language: 'Deutsch' }]}
                onEditLanguage={vi.fn()}
                onDeleteLanguage={vi.fn()}
                mayRestore
            />,
        );

        // Exactly one delete button: the non-default live row. The default row has none.
        expect(screen.getAllByRole('button', { name: 'Delete language' })).toHaveLength(1);
        expect(screen.getByTestId('default-language-no-delete')).toBeInTheDocument();
    });
});
