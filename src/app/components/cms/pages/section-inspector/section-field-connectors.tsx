/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import React, { useCallback, useMemo } from 'react';
import { Group, Stack, Text } from '@mantine/core';
import { FieldRenderer, type IFieldData } from '../../shared/field-renderer/FieldRenderer';
import { OptionCatalogEditor } from '../../shared/field-components/OptionCatalogEditor';
import {
    itemTextsFromLabels,
    labelsFromItemTexts,
    parseOptionValues,
    type TOptionLabels,
} from '../../shared/field-components/option-catalog-editor.utils';
import { FieldsMapField } from '../../shared/field-components/FieldsMapField';
import { TextEntryInput } from '../../shared/text-entry/TextEntryInput';
import { StructureTextsPanel } from '../../shared/text-entry/StructureTextInput';
import { isFormListEditorField } from '../../shared/field-components/form-list/FormListFieldEditor';

const STRUCTURE_HELP = 'The texts of its items (labels) are edited in the editing language beside the items; the JSON holds no texts.';
import { LocaleTabBadges, type ILocaleTabLanguage } from '../../shared/locale-tabs/LocaleTabBadges';
import { useSectionFormStore } from '../../../../store/sectionFormStore';
import { type ISectionField, type ISectionDataTableInfo } from '../../../../../types/responses/admin/admin.types';

interface ISectionLanguage {
    id: number;
    language: string;
    locale?: string;
}

const EMPTY_ITEM_TEXTS: Record<string, Record<number, string>> = {};

interface ISectionLanguageSwitchProps {
    languages: ISectionLanguage[];
    activeLanguageId: string;
    onActiveLanguageChange: (languageId: string) => void;
}

/**
 * The one language switch of the section inspector: it picks the editing language of every text input of the
 * section (plain fields, option labels). A language shows as translated when the section has any text in it.
 */
export const SectionLanguageSwitch = React.memo(function SectionLanguageSwitch({
    languages,
    activeLanguageId,
    onActiveLanguageChange,
}: ISectionLanguageSwitchProps) {
    const fields = useSectionFormStore((state) => state.fields);
    const itemTexts = useSectionFormStore((state) => state.itemTexts);

    const localeLanguages = useMemo<ILocaleTabLanguage[]>(() => languages.map((language) => {
        const inFields = Object.values(fields).some((byLanguage) => (byLanguage[language.id] ?? '').trim() !== '');
        const inItems = Object.values(itemTexts).some((items) =>
            Object.values(items).some((byLanguage) => (byLanguage[language.id] ?? '').trim() !== ''),
        );
        return {
            id: language.id,
            language: language.language,
            locale: language.locale,
            hasTranslation: inFields || inItems,
        };
    }), [languages, fields, itemTexts]);

    return (
        <Group justify="space-between" gap="xs" wrap="nowrap">
            <Text size="xs" c="dimmed">Editing language</Text>
            <LocaleTabBadges
                languages={localeLanguages}
                activeLanguageId={activeLanguageId}
                onActiveLanguageChange={onActiveLanguageChange}
            />
        </Group>
    );
});

interface ISectionContentFieldProps {
    field: ISectionField;
    /** The editing language: the inspector's one language switch drives every text input of the section. */
    language: ISectionLanguage;
    /** The language visitors fall back to when the editing language has no text. */
    defaultLanguage: ISectionLanguage | null;
    dataVariables?: Record<string, string>;
    className?: string;
}

/**
 * Store-connected content field component
 * Subscribes only to its text in the editing language (and in the default language, which shows greyed while the
 * editing language has none). Changes to other fields don't trigger re-renders.
 */
export const SectionContentField = React.memo(function SectionContentField({
    field,
    language,
    defaultLanguage,
    dataVariables,
    className,
}: ISectionContentFieldProps) {
    const value = useSectionFormStore((state) => state.fields[field.name]?.[language.id] ?? '');
    const inheritedValue = useSectionFormStore(
        (state) => (defaultLanguage ? state.fields[field.name]?.[defaultLanguage.id] ?? '' : ''),
    );
    const setContentField = useSectionFormStore((state) => state.setContentField);

    const handleChange = useCallback((newValue: string) => {
        setContentField(field.name, language.id, newValue);
    }, [field.name, language.id, setContentField]);

    const handleReset = useCallback(() => {
        setContentField(field.name, language.id, '');
    }, [field.name, language.id, setContentField]);

    const fieldData: IFieldData = {
        id: field.id,
        name: field.name,
        title: field.title,
        type: field.type,
        default_value: field.default_value,
        help: field.help,
        disabled: field.disabled,
        hidden: field.hidden,
        translatable: field.translatable,
        config: field.config,
        translations: field.translations,
    };

    const isDefaultLanguage = defaultLanguage === null || defaultLanguage.id === language.id;

    return (
        <TextEntryInput
            key={`${field.id}-${language.id}`}
            field={fieldData}
            language={language}
            value={value}
            onChange={handleChange}
            inherited={isDefaultLanguage || defaultLanguage === null
                ? null
                : { language: defaultLanguage, value: inheritedValue }}
            onReset={isDefaultLanguage ? undefined : handleReset}
            className={className}
            dataVariables={dataVariables}
        />
    );
});

interface ISectionPropertyFieldProps {
    field: ISectionField;
    dataVariables?: Record<string, string>;
    className?: string;
    sectionId?: number | null;
    styleName?: string;
    ownedDataTable?: ISectionDataTableInfo;
    /** Refused-save message for this field (e.g. Allow add on a foreign-table list). */
    error?: string;
}

/**
 * Store-connected property field component
 * Subscribes only to its specific property value
 * This ensures that changes to other properties don't trigger re-renders
 */
export const SectionPropertyField = React.memo(function SectionPropertyField({
    field,
    dataVariables,
    className,
    sectionId,
    styleName,
    ownedDataTable,
    error,
}: ISectionPropertyFieldProps) {
    // Granular selector - subscribes only to this specific property's value
    const value = useSectionFormStore(
        (state) => state.properties[field.name] ?? ''
    );

    const setPropertyField = useSectionFormStore((state) => state.setPropertyField);

    const handleChange = useCallback((newValue: string | boolean) => {
        setPropertyField(field.name, newValue);
    }, [field.name, setPropertyField]);

    // Property & override selects (shared_*/web_*/mobile_* and plain properties)
    // must always be clearable: clearing an override (e.g. badge `web_variant`)
    // resets it back to the inherited/shared value, and clearing a shared field
    // reverts it to the style default. Some fields are seeded with
    // `config.clearable: false`, which would otherwise hide the clear (×) button.
    const config: IFieldData['config'] = field.config
        ? { ...field.config, clearable: true }
        : field.config;

    const textKeys = field.config?.text_keys;
    const isStructure = textKeys !== undefined && textKeys.length > 0;
    const fieldData: IFieldData = {
        id: field.id,
        name: field.name,
        title: field.title,
        type: field.type,
        default_value: field.default_value,
        // The stored help of a structured property still describes texts inside the JSON, which the server refuses
        help: isStructure ? STRUCTURE_HELP : field.help,
        disabled: field.disabled,
        hidden: field.hidden,
        translatable: field.translatable,
        value: field.value,
        config,
        translations: field.translations
    };
    const hasOwnTextEditor = field.name === 'data_config' || field.type === 'fields-map' || isFormListEditorField(styleName, field.name);

    return (
        <Stack gap={4}>
            <FieldRenderer
                key={`${field.id}-property`}
                field={fieldData}
                value={value}
                onChange={handleChange}
                className={className}
                dataVariables={dataVariables}
                sectionId={sectionId}
                styleName={styleName}
                ownedDataTable={ownedDataTable}
            />
            {isStructure && !hasOwnTextEditor ? (
                <StructureTextsPanel fieldName={field.name} raw={String(value)} declarations={textKeys} />
            ) : null}
            {error ? (
                <Text size="xs" c="red" role="alert">
                    {error}
                </Text>
            ) : null}
        </Stack>
    );
});

interface ISectionOptionCatalogEditorProps {
    catalogField: string;
    /** The catalogue as the server stored it: the values in it are saved options whose code is read-only. */
    savedCatalog: string | null | undefined;
    /** The editing language: the inspector's one language switch. */
    language: ISectionLanguage;
    defaultLanguage: ISectionLanguage | null;
    languages: ISectionLanguage[];
    dataVariables?: Record<string, string>;
}

/** The columns of an entry table; their headers are texts of `fields_map` in the inspector's editing language. */
export const SectionFieldsMapEditor = React.memo(function SectionFieldsMapEditor() {
    const catalogValue = useSectionFormStore(
        (state) => String(state.properties.fields_map ?? ''),
    );
    const setPropertyField = useSectionFormStore((state) => state.setPropertyField);

    const handleCatalogChange = useCallback((value: string) => {
        setPropertyField('fields_map', value);
    }, [setPropertyField]);

    return (
        <FieldsMapField
            catalogValue={catalogValue}
            onCatalogChange={handleCatalogChange}
        />
    );
});
export const SectionOptionCatalogEditor = React.memo(function SectionOptionCatalogEditor({
    catalogField,
    savedCatalog,
    language,
    defaultLanguage,
    languages,
    dataVariables,
}: ISectionOptionCatalogEditorProps) {
    const catalogValue = useSectionFormStore(
        (state) => String(state.properties[catalogField] ?? ''),
    );
    const itemTexts = useSectionFormStore(
        (state) => state.itemTexts[catalogField] ?? EMPTY_ITEM_TEXTS,
    );
    const setPropertyField = useSectionFormStore((state) => state.setPropertyField);
    const setItemTexts = useSectionFormStore((state) => state.setItemTexts);

    const labels = useMemo(() => labelsFromItemTexts(itemTexts), [itemTexts]);
    const savedValues = useMemo(() => parseOptionValues(savedCatalog), [savedCatalog]);

    const handleCatalogChange = useCallback((value: string) => {
        setPropertyField(catalogField, value);
    }, [catalogField, setPropertyField]);

    const handleLabelsChange = useCallback((next: TOptionLabels) => {
        setItemTexts(catalogField, itemTextsFromLabels(next));
    }, [catalogField, setItemTexts]);

    return (
        <OptionCatalogEditor
            catalogValue={catalogValue}
            labels={labels}
            savedValues={savedValues}
            language={language}
            defaultLanguage={defaultLanguage}
            languages={languages}
            onCatalogChange={handleCatalogChange}
            onLabelsChange={handleLabelsChange}
            dataVariables={dataVariables}
        />
    );
});
