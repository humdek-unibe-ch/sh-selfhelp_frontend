/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo } from 'react';

export interface ILanguage {
    id: number;
    language: string;
    locale: string;
}

export interface IFieldTranslation {
    language_id: number;
    content: string | null;
}

export interface IFormField {
    id: number;
    name: string;
    type: string | null;
    default_value: string | null;
    help: string | null;
    disabled: boolean;
    hidden: number;
    /** true: a text per language (`translations`); false: a property, one value for everybody (`value`). */
    translatable: boolean;
    /** The stored value of a property field (null: not set). */
    value?: string | null;
    translations: IFieldTranslation[];
}

export interface IProcessedFormData {
    contentFields: Record<string, Record<number, string>>;
    propertyFields: Record<string, string | boolean>;
}

export interface IFieldFormHandlerProps {
    fields: IFormField[];
    languages: ILanguage[];
    componentName?: string;
}

export function useFieldFormHandler({ fields, languages }: IFieldFormHandlerProps) {
    
    const processedData = useMemo<IProcessedFormData>(() => {
        if (!fields.length || !languages.length) {
            return {
                contentFields: {},
                propertyFields: {}
            };
        }

        // Separate content fields (translatable) from property fields (one value for everybody)
        const contentFields = fields.filter(field => field.translatable);
        const propertyFields = fields.filter(field => !field.translatable);

        // Process content fields (translatable)
        const contentFieldsObject: Record<string, Record<number, string>> = {};
        contentFields.forEach(field => {
            contentFieldsObject[field.name] = {};

            // Initialize all languages with empty strings first
            languages.forEach(lang => {
                contentFieldsObject[field.name][lang.id] = '';
            });

            // Then populate with actual data from translations
            field.translations.forEach(translation => {

                // Find matching language by ID
                const matchingLang = languages.find(lang => lang.id === translation.language_id);

                if (matchingLang) {
                    const value = translation.content || field.default_value || '';
                    contentFieldsObject[field.name][matchingLang.id] = value;
                }
            });

        });

        // Process property fields (non-translatable)
        const propertyFieldsObject: Record<string, string | boolean> = {};
        propertyFields.forEach(field => {

            // For property fields, use the stored value, else the default
            const value = field.value || field.default_value || '';

            // Convert to appropriate type based on field type
            if (field.type === 'checkbox') {
                propertyFieldsObject[field.name] = value === '1' || value === 'true' || value === 'on';
            } else {
                propertyFieldsObject[field.name] = value;
            }

        });

        const result = {
            contentFields: contentFieldsObject,
            propertyFields: propertyFieldsObject
        };

        return result;
    }, [fields, languages]);

    return processedData;
}

/** Form-values shape mutated by {@link createFieldChangeHandlers}. */
interface IFieldChangeHandlerState {
    fields: Record<string, Record<string, string>>;
    properties: Record<string, string | boolean>;
}

/**
 * Utility function to create form change handlers
 */
export function createFieldChangeHandlers(
    setFormValues: React.Dispatch<React.SetStateAction<IFieldChangeHandlerState>>,
    _componentName?: string
) {
    const handleContentFieldChange = (fieldName: string, languageId: number | null, value: string | boolean) => {
        if (!languageId) return;

        setFormValues(prev => ({
            ...prev,
            fields: {
                ...prev.fields,
                [fieldName]: {
                    ...prev.fields[fieldName],
                    [languageId]: String(value)
                }
            }
        }));
    };

    const handlePropertyFieldChange = (fieldName: string, languageId: number | null, value: string | boolean) => {

        setFormValues(prev => {
            const newFormValues = {
                ...prev,
                properties: {
                    ...prev.properties,
                    [fieldName]: value
                }
            };
            return newFormValues;
        });
    };

    return {
        handleContentFieldChange,
        handlePropertyFieldChange
    };
} 