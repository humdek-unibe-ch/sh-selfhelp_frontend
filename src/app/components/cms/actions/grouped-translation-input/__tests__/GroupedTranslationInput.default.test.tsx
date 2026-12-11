/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * B19 / D261: the "has no text: visitors see …" hint names the language the server marks `isDefault`, not the first
 * language of `/languages`. The real `usePublicLanguages` runs over a mocked client answer with English second.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { GroupedTranslationInput } from '../GroupedTranslationInput';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('../../../../../../api/base.api', () => ({
    permissionAwareApiClient: { get },
}));

// The mention and rich editors need a browser; a plain input named by the field title stands in.
vi.mock('../../../shared/field-renderer/FieldRenderer', () => ({
    FieldRenderer: ({ field, value, onChange }: { field: { title: string }; value: string; onChange: (value: string) => void }) => (
        <input aria-label={field.title} value={value} onChange={(event) => onChange(event.target.value)} />
    ),
}));

describe('GroupedTranslationInput default language', () => {
    it('names the language marked isDefault in the hint, and shows no hint on that language', async () => {
        get.mockResolvedValue({
            data: {
                data: [
                    { id: 1, locale: 'de-CH', language: 'Deutsch (Schweiz)', csvSeparator: ';', isDefault: false },
                    { id: 2, locale: 'en-GB', language: 'English (GB)', csvSeparator: ',', isDefault: true },
                ],
            },
        });

        renderWithProviders(
            <GroupedTranslationInput
                subjectValue={{ 2: 'Welcome' }}
                bodyValue={{ 2: '<p>Thanks</p>' }}
                onSubjectChange={vi.fn()}
                onBodyChange={vi.fn()}
            />,
        );

        await waitFor(() => expect(screen.getByText('de-CH')).toBeInTheDocument());

        fireEvent.click(screen.getByText('en-GB'));
        expect(screen.getByLabelText('Subject')).toHaveValue('Welcome');
        expect(screen.queryAllByTestId('text-entry-inherited')).toHaveLength(0);
        expect(screen.queryByText(/has no text/)).not.toBeInTheDocument();

        fireEvent.click(screen.getByText('de-CH'));
        expect(screen.getByLabelText('Subject')).toHaveValue('');
        const inherited = screen.getAllByTestId('text-entry-inherited').map((node) => node.textContent);
        expect(inherited).toEqual([
            'Deutsch (Schweiz) has no text: visitors see the English (GB) text “Welcome”',
            'Deutsch (Schweiz) has no text: visitors see the English (GB) text “Thanks”',
        ]);
    });
});
