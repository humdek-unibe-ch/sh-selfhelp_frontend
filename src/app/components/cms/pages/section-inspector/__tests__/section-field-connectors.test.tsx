/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Regression coverage for the property/override "clear selection" fix.
 *
 * Variant select fields are seeded with `config.clearable: false`, which made
 * `SelectField` render the Mantine Select WITHOUT a clear (×) button — so an
 * author who set an override like badge `web_variant` could never remove it to
 * revert to the inherited/shared value. `SectionPropertyField` now forces
 * `clearable: true` on the config it hands to `FieldRenderer`, while
 * `SectionContentField` leaves content config untouched.
 *
 * `FieldRenderer` is mocked so we assert the exact config the connector forwards
 * (the contract the fix changes), not Mantine's internal clear-button DOM.
 *
 * It also pins the text-store contract of the content connector: it reads and writes the text of the EDITING language
 * (`fields[name][languageId]`), and an editing language other than the default one shows the default language's text
 * greyed while it has none (the text a visitor would get).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { IFieldData } from '../../../shared/field-renderer/FieldRenderer';
import { useSectionFormStore } from '../../../../../store/sectionFormStore';
import type { ISectionField } from '../../../../../../types/responses/admin/admin.types';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

// Capture the config `FieldRenderer` receives from each connector.
vi.mock('../../../shared/field-renderer/FieldRenderer', () => ({
    FieldRenderer: ({
        field,
        value,
        languageId,
        onChange,
    }: {
        field: IFieldData;
        value: string;
        languageId?: number;
        onChange: (value: string) => void;
    }) => (
        <div
            data-testid={`fr-${field.name}`}
            data-clearable={String(field.config?.clearable)}
            data-language-id={String(languageId)}
        >
            <input
                aria-label={`input-${field.name}`}
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
        </div>
    ),
}));

import { SectionPropertyField, SectionContentField } from '../section-field-connectors';

function selectField(name: string): ISectionField {
    return {
        id: Math.floor(Math.random() * 1e6),
        name,
        scope: 'web',
        type: 'select',
        default_value: null,
        title: null,
        help: null,
        disabled: false,
        hidden: 0,
        translatable: false,
        value: null,
        // Seeded variant config: explicitly NOT clearable — the bug source.
        config: {
            clearable: false,
            searchable: false,
            options: [{ value: 'dot', text: 'Dot' }],
        },
        translations: [],
    } as unknown as ISectionField;
}

const german = { id: 1, language: 'Deutsch', locale: 'de-CH' };
const english = { id: 2, language: 'English', locale: 'en-GB' };

describe('SectionPropertyField — overrides are always clearable', () => {
    beforeEach(() => {
        useSectionFormStore.setState({ properties: { web_variant: 'dot' }, fields: {}, itemTexts: {} });
    });

    it('forces clearable:true on a property/override select seeded clearable:false', () => {
        // SectionPropertyField wraps FieldRenderer in Mantine Stack (error slot).
        renderWithProviders(<SectionPropertyField field={selectField('web_variant')} />);
        expect(screen.getByTestId('fr-web_variant').getAttribute('data-clearable')).toBe('true');
    });

    it('leaves a content field config untouched (no forced clearable)', () => {
        const field = selectField('label');
        renderWithProviders(
            <SectionContentField field={field} language={english} defaultLanguage={german} />,
        );
        // Content path passes config straight through → stays clearable:false.
        expect(screen.getByTestId('fr-label').getAttribute('data-clearable')).toBe('false');
    });

    it('edits the text of the editing language', async () => {
        useSectionFormStore.setState({ fields: { label: { 1: 'Hallo', 2: 'Hello' } } });
        renderWithProviders(
            <SectionContentField field={selectField('label')} language={english} defaultLanguage={german} />,
        );

        expect(screen.getByTestId('fr-label').getAttribute('data-language-id')).toBe('2');
        const input = screen.getByLabelText('input-label');
        expect(input).toHaveValue('Hello');

        await userEvent.type(input, '!');
        expect(useSectionFormStore.getState().fields.label).toEqual({ 1: 'Hallo', 2: 'Hello!' });
    });

    it('shows the default language text greyed while the editing language has none, and resets back to it', async () => {
        useSectionFormStore.setState({ fields: { label: { 1: 'Hallo' } } });
        const { rerender } = renderWithProviders(
            <SectionContentField field={selectField('label')} language={english} defaultLanguage={german} />,
        );
        expect(screen.getByTestId('text-entry-inherited')).toHaveTextContent('Hallo');

        await userEvent.type(screen.getByLabelText('input-label'), 'Hi');
        expect(useSectionFormStore.getState().fields.label[2]).toBe('Hi');
        expect(screen.queryByTestId('text-entry-inherited')).toBeNull();

        await userEvent.click(screen.getByRole('button', { name: 'Reset label in English' }));
        expect(useSectionFormStore.getState().fields.label[2]).toBe('');
        expect(screen.getByTestId('text-entry-inherited')).toHaveTextContent('Hallo');

        // The default language itself never inherits and has nothing to reset
        rerender(<SectionContentField field={selectField('label')} language={german} defaultLanguage={german} />);
        expect(screen.queryByTestId('text-entry-inherited')).toBeNull();
        expect(screen.queryByRole('button', { name: /^Reset/ })).toBeNull();
    });

    it('does not crash when a property field has no config', () => {
        const field = { ...selectField('plain'), config: undefined } as unknown as ISectionField;
        renderWithProviders(<SectionPropertyField field={field} />);
        expect(screen.getByTestId('fr-plain').getAttribute('data-clearable')).toBe('undefined');
    });
});
