/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The one text input of the section inspector: it edits the text of the editing language and shows the text visitors
 * fall back to (greyed) while that language has none. The control inside (a rich mention editor in the app, which
 * needs a browser) is stood in by a plain input: the behaviour under test is the wrapper's.
 */
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IFieldData } from '../../field-renderer/FieldRenderer';
import { TextEntryInput, inheritedPreview } from '../TextEntryInput';

vi.mock('../../field-renderer/FieldRenderer', () => ({
    FieldRenderer: ({
        field,
        value,
        onChange,
        locale,
    }: {
        field: IFieldData;
        value: string;
        onChange: (value: string) => void;
        locale?: string;
    }) => (
        <input
            aria-label={field.title ?? field.name}
            data-control={field.type}
            data-locale={locale}
            value={value}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));

const german = { id: 1, language: 'Deutsch', locale: 'de-CH' };
const english = { id: 2, language: 'English', locale: 'en-GB' };

const field: IFieldData = {
    id: 7,
    name: 'qa_label',
    title: 'Label',
    type: 'text',
    default_value: null,
    help: null,
    translatable: true,
    translations: [],
};

describe('TextEntryInput', () => {
    it('shows the text of the editing language and reports a change', async () => {
        const onChange = vi.fn();
        renderWithProviders(
            <TextEntryInput field={field} language={german} value="Hallo" onChange={onChange} />,
        );

        const input = screen.getByRole('textbox', { name: 'Label' });
        expect(input).toHaveValue('Hallo');

        await userEvent.type(input, '!');
        expect(onChange).toHaveBeenLastCalledWith('Hallo!');
    });

    it('greys the inherited text while the editing language has none', () => {
        renderWithProviders(
            <TextEntryInput
                field={field}
                language={english}
                value=""
                onChange={() => {}}
                inherited={{ language: german, value: 'Hallo Welt' }}
            />,
        );

        const note = screen.getByTestId('text-entry-inherited');
        expect(note).toHaveTextContent('English has no text');
        expect(note).toHaveTextContent('Deutsch');
        expect(note).toHaveTextContent('Hallo Welt');
        // Nothing to reset while the language has no text of its own
        expect(screen.queryByRole('button', { name: /^Reset/ })).toBeNull();
    });

    it('shows no inherited text when the editing language has its own text', () => {
        renderWithProviders(
            <TextEntryInput
                field={field}
                language={english}
                value="Hello world"
                onChange={() => {}}
                inherited={{ language: german, value: 'Hallo Welt' }}
                onReset={() => {}}
            />,
        );

        expect(screen.queryByTestId('text-entry-inherited')).toBeNull();
    });

    it('shows no inherited text when there is nothing to inherit or the language is the default one', () => {
        const { rerender } = renderWithProviders(
            <TextEntryInput
                field={field}
                language={english}
                value=""
                onChange={() => {}}
                inherited={{ language: german, value: '   ' }}
            />,
        );
        expect(screen.queryByTestId('text-entry-inherited')).toBeNull();

        rerender(
            <TextEntryInput
                field={field}
                language={german}
                value=""
                onChange={() => {}}
                inherited={{ language: german, value: 'Hallo Welt' }}
            />,
        );
        expect(screen.queryByTestId('text-entry-inherited')).toBeNull();
    });

    it('resets a language that has its own text so the inherited text shows again', async () => {
        const onReset = vi.fn();
        renderWithProviders(
            <TextEntryInput
                field={field}
                language={english}
                value="Hello world"
                onChange={() => {}}
                inherited={{ language: german, value: 'Hallo Welt' }}
                onReset={onReset}
            />,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Reset Label in English' }));
        expect(onReset).toHaveBeenCalledTimes(1);
    });

    it('offers no reset for the default language', () => {
        renderWithProviders(
            <TextEntryInput
                field={field}
                language={german}
                value="Hallo Welt"
                onChange={() => {}}
                inherited={null}
                onReset={() => {}}
            />,
        );

        expect(screen.queryByRole('button', { name: /^Reset/ })).toBeNull();
    });

    it('rich text and localized image', () => {
        const body: IFieldData = { ...field, id: 8, name: 'text', title: 'Body', type: 'textarea' };
        const image: IFieldData = { ...field, id: 9, name: 'img_src', title: 'Image', type: 'select-image' };
        renderWithProviders(
            <>
                <TextEntryInput
                    field={body}
                    language={german}
                    value=""
                    onChange={() => {}}
                    inherited={{ language: english, value: '<p>Hello <strong>world</strong></p>' }}
                />
                <TextEntryInput
                    field={image}
                    language={german}
                    value=""
                    onChange={() => {}}
                    inherited={{ language: english, value: '/assets/welcome-en.png' }}
                />
            </>,
        );

        expect(screen.getByRole('textbox', { name: 'Body' })).toHaveAttribute('data-control', 'textarea');
        expect(screen.getByRole('textbox', { name: 'Body' })).toHaveAttribute('data-locale', 'de-CH');
        expect(screen.getByRole('textbox', { name: 'Image' })).toHaveAttribute('data-control', 'select-image');
        const notes = screen.getAllByTestId('text-entry-inherited');
        expect(notes).toHaveLength(2);
        expect(notes[0]).toHaveTextContent('Deutsch has no text: visitors see the English text “Hello world”');
        expect(notes[1]).toHaveTextContent('/assets/welcome-en.png');
        for (const note of notes) {
            expect(note.getAttribute('style') ?? '').toContain('--mantine-color-dimmed');
        }
    });
});

describe('inheritedPreview', () => {
    it('removes markup and collapses white space', () => {
        expect(inheritedPreview('<p>Hello   <strong>world</strong></p>\n<p>again</p>')).toBe('Hello world again');
    });

    it('cuts a long text with an ellipsis', () => {
        const preview = inheritedPreview('x'.repeat(400));
        expect(preview.length).toBe(161);
        expect(preview.endsWith('…')).toBe(true);
    });
});
