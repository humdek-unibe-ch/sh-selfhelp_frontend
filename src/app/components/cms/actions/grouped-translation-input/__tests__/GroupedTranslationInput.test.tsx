/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { GroupedTranslationInput } from '../GroupedTranslationInput';

vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({
        languages: [
            { id: 1, locale: 'de-CH', language: 'Deutsch' },
            { id: 2, locale: 'en-GB', language: 'English' },
        ],
        defaultLanguage: { id: 1, locale: 'de-CH', language: 'Deutsch' },
        isLoading: false,
    }),
}));

// The mention and rich editors need a browser; a plain input named by the field title stands in.
vi.mock('../../../shared/field-renderer/FieldRenderer', () => ({
    FieldRenderer: ({ field, value, onChange }: { field: { title: string }; value: string; onChange: (value: string) => void }) => (
        <input aria-label={field.title} value={value} onChange={(event) => onChange(event.target.value)} />
    ),
}));

describe('GroupedTranslationInput', () => {
    it('drives subject and body with one language switch and shows the default texts greyed', () => {
        const onSubjectChange = vi.fn();
        renderWithProviders(
            <GroupedTranslationInput
                subjectValue={{ 1: 'Willkommen' }}
                bodyValue={{ 1: '<p>Danke</p>' }}
                onSubjectChange={onSubjectChange}
                onBodyChange={vi.fn()}
            />,
        );

        expect(screen.getByLabelText('Subject')).toHaveValue('Willkommen');
        fireEvent.click(screen.getByText('en-GB'));

        expect(screen.getByLabelText('Subject')).toHaveValue('');
        expect(screen.getByLabelText('Body')).toHaveValue('');
        const inherited = screen.getAllByTestId('text-entry-inherited').map((node) => node.textContent);
        expect(inherited).toEqual([
            'English has no text: visitors see the Deutsch text “Willkommen”',
            'English has no text: visitors see the Deutsch text “Danke”',
        ]);

        fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Welcome' } });
        expect(onSubjectChange).toHaveBeenCalledWith({ 1: 'Willkommen', 2: 'Welcome' });
    });

    it('resets a language: its text is removed, not saved empty', () => {
        const onSubjectChange = vi.fn();
        renderWithProviders(
            <GroupedTranslationInput
                subjectValue={{ 1: 'Willkommen', 2: 'Welcome' }}
                onSubjectChange={onSubjectChange}
                onBodyChange={vi.fn()}
            />,
        );

        expect(screen.queryByRole('button', { name: /Reset Subject/ })).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('en-GB'));
        fireEvent.click(screen.getByRole('button', { name: 'Reset Subject in English' }));

        expect(onSubjectChange).toHaveBeenCalledWith({ 1: 'Willkommen' });
    });
});
