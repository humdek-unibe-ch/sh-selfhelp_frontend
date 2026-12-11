/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { OptionCatalogEditor } from '../OptionCatalogEditor';
import {
    buildItemTextEntries,
    itemTextsFromAnswer,
    itemTextsFromLabels,
    labelsFromItemTexts,
    optionEditorLabels,
    parseOptionEditorRows,
    parseOptionValues,
    serializeOptionEditorRows,
    validateOptionEditorRows,
} from '../option-catalog-editor.utils';

// The label control (a rich mention editor in the app, which needs a browser) is stood in by a plain input
vi.mock('../../field-renderer/FieldRenderer', () => ({
    FieldRenderer: ({
        field,
        value,
        onChange,
    }: {
        field: { name: string; title: string | null };
        value: string;
        onChange: (value: string) => void;
    }) => (
        <input
            aria-label={field.title ?? field.name}
            value={value}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));

const GERMAN = { id: 1, language: 'German', locale: 'de-CH' };
const ENGLISH = { id: 2, language: 'English', locale: 'en-GB' };
const LANGUAGES = [GERMAN, ENGLISH];

describe('option catalog editor contract', () => {
    it('loads the labels per language and reports row/language-specific validation errors', () => {
        const rows = parseOptionEditorRows(
            JSON.stringify([
                { value: 'release', sort: 1 },
                { value: 'release' },
                { value: 'invalid code' },
                { value: '' },
            ]),
            { release: { 1: 'Freigabe' } },
            LANGUAGES,
        );

        expect(rows[0]?.labels).toEqual({ 1: 'Freigabe', 2: '' });
        expect(validateOptionEditorRows(rows, ENGLISH).map((issue) => issue.message)).toEqual(
            expect.arrayContaining([
                'Row 1, English (en-GB): label is required.',
                'Row 2: code "release" duplicates row 1.',
                'Row 3: code "invalid code" may contain only letters, numbers, dot, underscore, and hyphen.',
                'Row 4: code is required.',
            ]),
        );
    });

    it('needs a label in the default language only: the other languages inherit it', () => {
        const rows = parseOptionEditorRows(
            JSON.stringify([{ value: 'release', sort: 1 }]),
            { release: { 1: 'Freigabe' } },
            LANGUAGES,
        );

        expect(validateOptionEditorRows(rows, GERMAN)).toEqual([]);
        expect(validateOptionEditorRows(rows, null)).toEqual([]);
        expect(validateOptionEditorRows(rows, ENGLISH)).toHaveLength(1);
    });

    it('flags the rows the server stored as saved, once per value', () => {
        const rows = parseOptionEditorRows(
            JSON.stringify([{ value: 'release' }, { value: 'notice' }, { value: 'release' }]),
            {},
            LANGUAGES,
            ['release'],
        );

        expect(rows.map((row) => row.saved === true)).toEqual([true, false, false]);
    });

    it('serializes the stable codes without any label, and the labels by code and language', () => {
        const rows = [{
            value: 'release',
            sort: '1',
            disabled: false,
            meta: { description: 'Release notes' },
            labels: { 1: 'Freigabe', 2: 'Release' },
        }, {
            value: 'notice',
            sort: '2',
            disabled: true,
            labels: { 1: 'Hinweis', 2: '' },
        }];

        expect(JSON.parse(serializeOptionEditorRows(rows))).toEqual([
            { value: 'release', sort: 1, meta: { description: 'Release notes' } },
            { value: 'notice', sort: 2, disabled: true },
        ]);
        expect(optionEditorLabels(rows)).toEqual({
            release: { 1: 'Freigabe', 2: 'Release' },
            notice: { 1: 'Hinweis' },
        });
    });

    it('keeps the labels in the form store as item texts and reads them back', () => {
        const labels = { release: { 1: 'Freigabe', 2: 'Release' } };
        const itemTexts = itemTextsFromLabels(labels);

        expect(Object.keys(itemTexts)).toEqual([JSON.stringify(['release', null])]);
        expect(labelsFromItemTexts(itemTexts)).toEqual(labels);
    });

    it('reads the item texts of the answer of the server', () => {
        const fromAnswer = itemTextsFromAnswer([
            {
                item_id: 'release',
                part: null,
                translations: [
                    { language_id: 1, language_code: 'de-CH', content: 'Freigabe' },
                    { language_id: 2, language_code: 'en-GB', content: null },
                ],
            },
        ]);

        expect(labelsFromItemTexts(fromAnswer)).toEqual({ release: { 1: 'Freigabe' } });
    });

    it('lists the values of a stored catalogue in order, without repeats', () => {
        expect(parseOptionValues('[{"value":"b"},{"value":"a"},{"value":"b"},{"sort":3},"x"]')).toEqual(['b', 'a']);
        expect(parseOptionValues('')).toEqual([]);
        expect(parseOptionValues('not json')).toEqual([]);
        expect(parseOptionValues(null)).toEqual([]);
    });

    describe('buildItemTextEntries', () => {
        const catalog = JSON.stringify([{ value: 'release' }, { value: 'notice' }]);

        it('sends the texts of the options the catalogue holds', () => {
            const entries = buildItemTextEntries(
                9,
                catalog,
                itemTextsFromLabels({ release: { 1: 'Freigabe', 2: 'Release' }, notice: { 1: 'Hinweis' }, retired: { 1: 'Alt' } }),
                LANGUAGES,
                [],
            );

            expect(entries).toEqual([
                { fieldId: 9, itemId: 'release', languageId: 1, value: 'Freigabe' },
                { fieldId: 9, itemId: 'release', languageId: 2, value: 'Release' },
                { fieldId: 9, itemId: 'notice', languageId: 1, value: 'Hinweis' },
            ]);
        });

        it('sends an emptied text as empty so the stored one is removed, and nothing for a language that never had one', () => {
            const entries = buildItemTextEntries(
                9,
                catalog,
                itemTextsFromLabels({ release: { 1: 'Freigabe' } }),
                LANGUAGES,
                [{
                    item_id: 'release',
                    part: null,
                    translations: [
                        { language_id: 1, language_code: 'de-CH', content: 'Freigabe' },
                        { language_id: 2, language_code: 'en-GB', content: 'Release' },
                    ],
                }],
            );

            expect(entries).toEqual([
                { fieldId: 9, itemId: 'release', languageId: 1, value: 'Freigabe' },
                { fieldId: 9, itemId: 'release', languageId: 2, value: '' },
            ]);
        });
    });

    it('renders one grid for the editing language and writes the catalogue and the labels', () => {
        const onCatalogChange = vi.fn();
        const onLabelsChange = vi.fn();
        renderWithProviders(
            <OptionCatalogEditor
                catalogValue={JSON.stringify([{ value: 'release', sort: 1 }])}
                labels={{ release: { 1: 'Freigabe', 2: 'Release' } }}
                savedValues={[]}
                language={ENGLISH}
                defaultLanguage={GERMAN}
                languages={LANGUAGES}
                onCatalogChange={onCatalogChange}
                onLabelsChange={onLabelsChange}
            />,
        );

        expect(screen.getByRole('textbox', { name: 'Option 1 label' })).toHaveValue('Release');

        fireEvent.change(screen.getByLabelText('Option 1 code'), {
            target: { value: 'release-v2' },
        });

        expect(onCatalogChange).toHaveBeenLastCalledWith(expect.stringContaining('"value": "release-v2"'));
        expect(onLabelsChange).toHaveBeenLastCalledWith({
            'release-v2': { 1: 'Freigabe', 2: 'Release' },
        });
    });

    it('edits only the label of the editing language', async () => {
        const onLabelsChange = vi.fn();
        renderWithProviders(
            <OptionCatalogEditor
                catalogValue={JSON.stringify([{ value: 'release', sort: 1 }])}
                labels={{ release: { 1: 'Freigabe' } }}
                savedValues={[]}
                language={ENGLISH}
                defaultLanguage={GERMAN}
                languages={LANGUAGES}
                onCatalogChange={() => {}}
                onLabelsChange={onLabelsChange}
            />,
        );

        await userEvent.type(screen.getByRole('textbox', { name: 'Option 1 label' }), 'R');

        expect(onLabelsChange).toHaveBeenLastCalledWith({ release: { 1: 'Freigabe', 2: 'R' } });
    });

    it('shows the default language label greyed while the editing language has none', () => {
        renderWithProviders(
            <OptionCatalogEditor
                catalogValue={JSON.stringify([{ value: 'release', sort: 1 }])}
                labels={{ release: { 1: 'Freigabe' } }}
                savedValues={[]}
                language={ENGLISH}
                defaultLanguage={GERMAN}
                languages={LANGUAGES}
                onCatalogChange={() => {}}
                onLabelsChange={() => {}}
            />,
        );

        expect(screen.getByTestId('text-entry-inherited')).toHaveTextContent('Freigabe');
    });

    // P1-A10: the code of an option the server stored is read-only, a new one is editable
    it('makes the code of a saved option read-only and keeps a new option editable', () => {
        renderWithProviders(
            <OptionCatalogEditor
                catalogValue={JSON.stringify([{ value: 'release', sort: 1 }, { value: 'draft', sort: 2 }])}
                labels={{ release: { 1: 'Freigabe' }, draft: { 1: 'Entwurf' } }}
                savedValues={['release']}
                language={GERMAN}
                defaultLanguage={GERMAN}
                languages={LANGUAGES}
                onCatalogChange={() => {}}
                onLabelsChange={() => {}}
            />,
        );

        expect(screen.getByLabelText('Option 1 code')).toHaveAttribute('readonly');
        expect(screen.getByLabelText('Option 2 code')).not.toHaveAttribute('readonly');
    });

    it('does not change the code of a saved option when someone types into it', async () => {
        const onCatalogChange = vi.fn();
        renderWithProviders(
            <OptionCatalogEditor
                catalogValue={JSON.stringify([{ value: 'release', sort: 1 }])}
                labels={{ release: { 1: 'Freigabe' } }}
                savedValues={['release']}
                language={GERMAN}
                defaultLanguage={GERMAN}
                languages={LANGUAGES}
                onCatalogChange={onCatalogChange}
                onLabelsChange={() => {}}
            />,
        );

        await userEvent.type(screen.getByLabelText('Option 1 code'), 'x');

        expect(onCatalogChange).not.toHaveBeenCalled();
        expect(screen.getByLabelText('Option 1 code')).toHaveValue('release');
    });

    it('adds an empty option row with an editable code', async () => {
        const onCatalogChange = vi.fn();
        renderWithProviders(
            <OptionCatalogEditor
                catalogValue="[]"
                labels={{}}
                savedValues={[]}
                language={GERMAN}
                defaultLanguage={GERMAN}
                languages={LANGUAGES}
                onCatalogChange={onCatalogChange}
                onLabelsChange={() => {}}
            />,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Add option' }));

        expect(screen.getByLabelText('Option 1 code')).not.toHaveAttribute('readonly');
        expect(JSON.parse(onCatalogChange.mock.calls.at(-1)?.[0] as string)).toEqual([{ value: '', sort: 1 }]);
    });

    it('asks for the label of the default language', () => {
        renderWithProviders(
            <OptionCatalogEditor
                catalogValue={JSON.stringify([{ value: 'release', sort: 1 }])}
                labels={{}}
                savedValues={[]}
                language={GERMAN}
                defaultLanguage={GERMAN}
                languages={LANGUAGES}
                onCatalogChange={() => {}}
                onLabelsChange={() => {}}
            />,
        );

        expect(screen.getByRole('alert')).toHaveTextContent('Row 1, German (de-CH): label is required.');
    });
});
