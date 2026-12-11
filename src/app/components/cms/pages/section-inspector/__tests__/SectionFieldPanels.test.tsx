/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * RTL coverage for the platform-aware section inspector (#2):
 *   - SectionInfoPanel shows a Web / Mobile / Both platform badge.
 *   - SectionFieldPanels renders Web / Mobile / Properties cards, and
 *     gates the Web/Mobile cards by the style's platform (a mobile-only style
 *     hides the Web card; the Mobile card stays).
 *
 * The heavy field renderers are stubbed so the test asserts the card structure,
 * not the field editors. Platform is resolved from the real shared registry; the
 * milestone-one core catalog is all `both`, so the mobile-only case uses a
 * registered (plugin) mobile-only style (`button` = both).
 */
import { afterAll, beforeAll, describe, it, expect, beforeEach, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
    extendStyleRegistry,
    _resetPluginStyleRegistry,
    type IStyleRegistryEntry,
} from '@selfhelp/shared/registry';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { useSectionFormStore } from '../../../../../store/sectionFormStore';
import type { ISectionField, ISectionDetails } from '../../../../../../types/responses/admin/admin.types';

// Stub the heavy field editors — we only assert the card structure here.
vi.mock('../section-field-connectors', () => ({
    SectionContentField: ({ field }: { field: ISectionField }) => <div>content:{field.name}</div>,
    SectionPropertyField: ({ field }: { field: ISectionField }) => <div>field:{field.name}</div>,
    SectionLanguageSwitch: () => <div>language-switch</div>,
    SectionOptionCatalogEditor: ({ catalogField }: { catalogField: string }) => <div>options-editor:{catalogField}</div>,
    SectionFieldsMapEditor: () => <div>fields-map-editor</div>,
}));
vi.mock('../../../shared', () => ({
    GlobalFieldRenderer: () => null,
}));

import { SectionFieldPanels } from '../SectionFieldPanels';
import { SectionInfoPanel } from '../section-field-groups';

function makeField(
    name: string,
    translatable = false,
    scope: ISectionField['scope'] = 'content',
    extras: Partial<ISectionField> = {},
): ISectionField {
    return {
        id: Math.floor(Math.random() * 1e6),
        name,
        scope,
        type: 'text',
        default_value: null,
        title: null,
        help: null,
        disabled: false,
        hidden: 0,
        translatable,
        value: null,
        translations: [],
        item_texts: [],
        ...extras,
    };
}

// Backend-shaped fixtures: every field carries the scope the backend emits
// (two dimensions — translatable + prefix). `value` is an unprefixed
// non-translatable property, so the backend classifies it `common` ->
// Properties card.
const baseFields: ISectionField[] = [
    makeField('label', true, 'content'),
    makeField('size', false, 'common'),
    makeField('value', false, 'common'),
    makeField('web_card_shadow', false, 'web'),
    makeField('mobile_variant', false, 'mobile'),
];

const panelProps = {
    sectionId: 1,
    languagesData: [{ id: 1, language: 'English', locale: 'en' }],
    defaultLanguage: { id: 1, language: 'English', locale: 'en' },
    activeLanguageTab: '1',
    onLanguageTabChange: () => {},
    dataVariables: {},
    hasMultipleLanguages: false,
};

function sectionDetails(styleName: string): ISectionDetails {
    return {
        id: 1,
        name: 'demo',
        style: { id: 1, name: styleName, type: 'component', description: '' },
    } as unknown as ISectionDetails;
}

const MOBILE_ONLY: IStyleRegistryEntry = {
    description: 'QA mobile-only plugin style',
    category: 'plugin',
    canHaveChildren: false,
    platforms: ['mobile'],
};

beforeAll(() => {
    extendStyleRegistry({ 'qa-mobile-only': MOBILE_ONLY }, { pluginId: 'qa-shp-section-panels' });
});
afterAll(() => {
    _resetPluginStyleRegistry();
});

describe('SectionInfoPanel — platform badge', () => {
    it('shows a Mobile badge for a mobile-only style', () => {
        renderWithProviders(<SectionInfoPanel section={sectionDetails('qa-mobile-only')} />);
        expect(screen.getByText('Mobile')).toBeInTheDocument();
    });

    it('shows a Web + Mobile badge for a both-platform style', () => {
        renderWithProviders(<SectionInfoPanel section={sectionDetails('button')} />);
        expect(screen.getByText('Web + Mobile')).toBeInTheDocument();
    });
});

describe('SectionFieldPanels — platform-aware cards', () => {
    beforeEach(() => {
        useSectionFormStore.setState({ properties: {} });
    });

    it('renders Web / Mobile / Properties cards for a both-platform style', () => {
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={baseFields} styleName="button" />);
        expect(screen.getByText('Properties')).toBeInTheDocument();
        expect(screen.getByText('Web Properties')).toBeInTheDocument();
        expect(screen.getByText('Mobile Properties')).toBeInTheDocument();
    });

    it('hides the Web card on a mobile-only style but keeps the Mobile card', () => {
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={baseFields} styleName="qa-mobile-only" />);
        expect(screen.getByText('Mobile Properties')).toBeInTheDocument();
        expect(screen.queryByText('Web Properties')).not.toBeInTheDocument();
    });

    it('puts mobile_* fields under the Mobile card only', () => {
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={baseFields} styleName="button" />);
        // The mobile_variant field stub renders once (inside the Mobile card).
        expect(screen.getByText('field:mobile_variant')).toBeInTheDocument();
        expect(screen.getByText('field:web_card_shadow')).toBeInTheDocument();
    });

    // The five settings are fields like the others, but they have their own
    // area: none of them is drawn as a card field, and condition/data_config
    // moved to inline editing — the inspector's Global Fields must no longer
    // offer them.
    it('does not offer condition or data_config in Global Fields', async () => {
        const user = userEvent.setup();
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={baseFields} styleName="button" />);

        // The Global Fields card still exists (css / css_mobile / debug remain)...
        expect(screen.getByText('Global Fields')).toBeInTheDocument();

        // ...but searching for the removed global field types matches nothing,
        // which hides the whole card.
        const search = screen.getByRole('textbox', { name: 'Search fields' });
        await user.type(search, 'condition');
        expect(screen.queryByText('Global Fields')).not.toBeInTheDocument();

        await user.clear(search);
        await user.type(search, 'data_config');
        expect(screen.queryByText('Global Fields')).not.toBeInTheDocument();
    });

    it('never draws a setting as a card field', () => {
        const withSettings: ISectionField[] = [
            ...baseFields,
            makeField('condition', false, 'common'),
            makeField('data_config', false, 'common'),
            makeField('css', false, 'common'),
            makeField('css_mobile', false, 'common'),
            makeField('debug', false, 'common'),
        ];
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={withSettings} styleName="button" />);

        for (const name of ['condition', 'data_config', 'css', 'css_mobile', 'debug']) {
            expect(screen.queryByText(`field:${name}`)).not.toBeInTheDocument();
            expect(screen.queryByText(`content:${name}`)).not.toBeInTheDocument();
        }
        expect(screen.getByText('field:size')).toBeInTheDocument();
    });

    it('offers one language switch for the whole section, and none with a single language', () => {
        const { rerender } = renderWithProviders(
            <SectionFieldPanels {...panelProps} fields={baseFields} styleName="button" />,
        );
        expect(screen.queryByText('language-switch')).not.toBeInTheDocument();

        rerender(
            <SectionFieldPanels
                {...panelProps}
                hasMultipleLanguages
                languagesData={[
                    { id: 1, language: 'Deutsch', locale: 'de-CH' },
                    { id: 2, language: 'English', locale: 'en-GB' },
                ]}
                fields={baseFields}
                styleName="button"
            />,
        );
        expect(screen.getAllByText('language-switch')).toHaveLength(1);
    });

    it('edits the options of a select in the option editor, not as a property field', () => {
        const optionFields: ISectionField[] = [
            makeField('options', false, 'common', { type: 'json', value: '[{"value":"a","sort":1}]' }),
            makeField('label', true, 'content'),
        ];
        renderWithProviders(<SectionFieldPanels {...panelProps} fields={optionFields} styleName="select" />);

        expect(screen.getByText('options-editor:options')).toBeInTheDocument();
        expect(screen.queryByText('field:options')).not.toBeInTheDocument();
        expect(screen.getByText('content:label')).toBeInTheDocument();
    });

    it('matches fields by label and help text, not only by name', async () => {
        const user = userEvent.setup();
        const fieldsWithLabel: ISectionField[] = [
            makeField('label_submit', true, 'content', {
                title: 'Submit label',
                help: 'Shown on the save button',
            }),
            makeField('size', false, 'common'),
        ];

        renderWithProviders(
            <SectionFieldPanels {...panelProps} fields={fieldsWithLabel} styleName="button" />,
        );

        const search = screen.getByRole('textbox', { name: 'Search fields' });
        await user.type(search, 'submit');

        expect(screen.getByText('content:label_submit')).toBeInTheDocument();
        expect(screen.queryByText('field:size')).not.toBeInTheDocument();
        expect(screen.getByText(/1 field/)).toBeInTheDocument();
    });
});
