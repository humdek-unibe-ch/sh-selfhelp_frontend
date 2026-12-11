/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { FieldsMapField } from '../FieldsMapField';
import { StructureTextsProvider, type IStructureTextsContextValue } from '../../text-entry/StructureTextInput';
import { itemTextKey, useSectionFormStore } from '../../../../../store/sectionFormStore';

// The text control (a rich mention editor in the app, which needs a browser) is stood in by a plain input
vi.mock('../../field-renderer/FieldRenderer', () => ({
    FieldRenderer: ({ field, value, onChange }: { field: { name: string; title: string | null }; value: string; onChange: (value: string) => void }) => (
        <input aria-label={field.title ?? field.name} value={value} onChange={(event) => onChange(event.target.value)} />
    ),
}));

vi.mock('../useResolvedDataTableName', () => ({
    useResolvedDataTableName: () => ({ tableName: 'qa_table', isLoading: false, needsDataTable: false }),
}));

vi.mock('../../../../../../hooks/useData', () => ({
    useTableColumns: () => ({
        data: { columns: [{ fieldKey: 'first_name' }, { fieldKey: 'last_name' }] },
        isLoading: false,
    }),
}));

const GERMAN = { id: 2, language: 'German', locale: 'de-CH' };
const ENGLISH = { id: 3, language: 'English', locale: 'en-GB' };

function context(language: typeof GERMAN): IStructureTextsContextValue {
    return { language, defaultLanguage: GERMAN, savedValues: {} };
}

/**
 * A header is a text of the column (`fields_map.<field_key>`) in the inspector's editing language; the list holds only
 * the field keys.
 */
describe('FieldsMapField headers', () => {
    beforeEach(() => {
        useSectionFormStore.getState().reset();
    });

    it('maps columns without a header input outside the inspector', () => {
        const onCatalogChange = vi.fn();
        renderWithProviders(
            <FieldsMapField catalogValue={JSON.stringify(['first_name'])} onCatalogChange={onCatalogChange} />,
        );

        expect(screen.queryByLabelText('Header label')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Add column' }));

        expect(onCatalogChange).toHaveBeenCalledWith(JSON.stringify(['first_name', 'last_name']));
    });

    it('writes the header of the editing language as an item text, never into the list', () => {
        const onCatalogChange = vi.fn();
        renderWithProviders(
            <StructureTextsProvider value={context(GERMAN)}>
                <FieldsMapField catalogValue={JSON.stringify(['first_name'])} onCatalogChange={onCatalogChange} />
            </StructureTextsProvider>,
        );

        fireEvent.change(screen.getByLabelText('Header label'), { target: { value: 'Vorname' } });

        expect(useSectionFormStore.getState().itemTexts.fields_map).toEqual({ [itemTextKey('first_name')]: { 2: 'Vorname' } });
        expect(onCatalogChange).not.toHaveBeenCalled();
    });

    it('shows the default language header greyed while the editing language has none', () => {
        useSectionFormStore.getState().setItemTexts('fields_map', { [itemTextKey('first_name')]: { 2: 'Vorname' } });
        renderWithProviders(
            <StructureTextsProvider value={context(ENGLISH)}>
                <FieldsMapField catalogValue={JSON.stringify(['first_name'])} onCatalogChange={vi.fn()} />
            </StructureTextsProvider>,
        );

        expect(screen.getByLabelText('Header label')).toHaveValue('');
        expect(screen.getByTestId('text-entry-inherited')).toHaveTextContent('Vorname');
    });
});
