/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import LanguageTabsWrapper from '../LanguageTabsWrapper';

vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({
        languages: [
            { id: 1, locale: 'de-CH', language: 'German', csvSeparator: ';' },
            { id: 2, locale: 'en-GB', language: 'English', csvSeparator: ',' },
        ],
        isLoading: false,
    }),
}));

describe('LanguageTabsWrapper', () => {
    it('seeds every language tab with a single value and reports the edited language', () => {
        const onChange = vi.fn();
        renderWithProviders(
            <LanguageTabsWrapper
                translatable
                name="bio"
                value="Shared seed"
                onChange={onChange}
            >
                {(_lang, currentValue, onValueChange) => (
                    <textarea
                        aria-label="bio-input"
                        value={currentValue}
                        onChange={(event) => onValueChange(event.target.value)}
                    />
                )}
            </LanguageTabsWrapper>,
        );

        const activeInput = () => screen.getByRole('textbox', { name: 'bio-input' });
        expect(activeInput()).toHaveValue('Shared seed');

        fireEvent.click(screen.getByRole('radio', { name: 'EN-GB' }));
        expect(activeInput()).toHaveValue('Shared seed');

        fireEvent.change(activeInput(), { target: { value: 'English bio' } });
        expect(onChange).toHaveBeenLastCalledWith('bio', [
            { language_id: 1, value: 'Shared seed' },
            { language_id: 2, value: 'English bio' },
        ]);

        fireEvent.click(screen.getByRole('radio', { name: 'DE-CH' }));
        expect(activeInput()).toHaveValue('Shared seed');
    });

    it('shows the explicit value of each language, and an empty one for a language without a value', () => {
        renderWithProviders(
            <LanguageTabsWrapper
                translatable
                name="bio"
                value={[{ language_id: 1, value: 'German bio' }]}
                onChange={vi.fn()}
            >
                {(_lang, currentValue) => (
                    <div data-testid="bio-value">{currentValue}</div>
                )}
            </LanguageTabsWrapper>,
        );

        expect(screen.getByRole('radio', { name: 'DE-CH' })).toBeInTheDocument();
        expect(screen.getByTestId('bio-value')).toHaveTextContent('German bio');

        fireEvent.click(screen.getByRole('radio', { name: 'EN-GB' }));
        expect(screen.getByTestId('bio-value')).toHaveTextContent('');
    });

    it('renders the label inline with the locale switcher', () => {
        renderWithProviders(
            <LanguageTabsWrapper
                translatable
                name="department"
                label="Abteilung"
                value=""
                onChange={vi.fn()}
            >
                {() => <input aria-label="department-input" />}
            </LanguageTabsWrapper>,
        );

        expect(screen.getByText('Abteilung')).toBeInTheDocument();
        expect(screen.getByRole('radiogroup', { name: 'Content language' })).toBeInTheDocument();
    });

    it('keeps the locale switcher out of submitted form data', () => {
        const { container } = renderWithProviders(
            <form>
                <LanguageTabsWrapper
                    translatable
                    name="answer"
                    value="Seed"
                    onChange={vi.fn()}
                >
                    {() => <textarea aria-label="answer-input" />}
                </LanguageTabsWrapper>
            </form>,
        );

        const keys = [...new FormData(container.querySelector('form')!).keys()];
        expect(keys.some((key) => key.startsWith('mantine-'))).toBe(false);
        expect(keys).toContain('section-locale-answer');
    });

    it('uses the first language of the list for a non-translatable field', () => {
        renderWithProviders(
            <LanguageTabsWrapper
                translatable={false}
                name="color"
                value="#fff"
                onChange={vi.fn()}
            >
                {(lang) => <div data-testid="lang-context">{`${lang.id}:${lang.locale}`}</div>}
            </LanguageTabsWrapper>,
        );
        expect(screen.getByTestId('lang-context')).toHaveTextContent('1:de-CH');
    });
});
