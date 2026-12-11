/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { type IPageField, type IPageFieldTranslation } from '../types/common/pages.type';
import { type IUpdatePageField } from '../types/requests/admin/update-page.types';
import { type ILanguage } from '../types/responses/admin/languages.types';

/**
 * The key of a value that has no language in the form values of a page or section (`values[field][key]`): a
 * property is one value for everybody. It is 0 like the "no language" of the API, never a language id.
 */
export const NO_LANGUAGE_FORM_KEY = 0;

export interface IFieldProcessingOptions {
    fields: IPageField[];
    formValues: Record<string, Record<number, string>>;
    languages: ILanguage[];
}

export interface IProcessedFieldResult {
    fieldEntries: IUpdatePageField[];
    contentFields: IPageField[];
    propertyFields: IPageField[];
}

/**
 * Gets the appropriate language IDs for a field based on its translation type
 *
 * Content fields (a text per language): all available languages
 * Property fields (one value for everybody): none, a property has no language
 *
 * @param field - The field to process
 * @param languages - Available languages
 * @returns Array of language IDs to process for this field
 */
export function getFieldLanguageIds(field: IPageField, languages: ILanguage[]): number[] {
    return field.translatable ? languages.map(lang => lang.id) : [];
}

/**
 * Processes a single field according to its translation type rules
 *
 * @param field - The field to process
 * @param formValues - Form values structure: formValues[fieldName][languageId]
 * @param languages - Available languages
 * @returns Array of field entries for the API
 */
export function processField(
  field: IPageField,
  formValues: Record<string, Record<number, string>>,
  languages: ILanguage[],
): IUpdatePageField[] {
  const fieldEntries: IUpdatePageField[] = [];

  if (!field.translatable) {
    // A property is one value for everybody: no language in the entry
    const fieldValues = formValues[field.name] as Record<string | number, string> | undefined;
    const content =
      fieldValues?.[NO_LANGUAGE_FORM_KEY]
      ?? fieldValues?.[String(NO_LANGUAGE_FORM_KEY)]
      ?? "";

    fieldEntries.push({
      fieldId: field.id,
      content: content,
    });
  } else {
    // Content fields: process for all languages
    const languageIds = getFieldLanguageIds(field, languages);

    languageIds.forEach((languageId) => {
      const content = formValues[field.name]?.[languageId] || "";

      // Content fields: always add for all languages
      fieldEntries.push({
        fieldId: field.id,
        languageId: languageId,
        content: content,
      });
    });
  }

  return fieldEntries;
}

/**
 * Processes all fields according to their kind (text per language or property)
 * 
 * @param options - Field processing options
 * @returns Processed field results with categorized fields and API entries
 */
export function processAllFields(options: IFieldProcessingOptions): IProcessedFieldResult {
    const { fields, formValues, languages } = options;
    const fieldEntries: IUpdatePageField[] = [];
    const contentFields: IPageField[] = [];
    const propertyFields: IPageField[] = [];
    
    fields.forEach(field => {
        // Categorize fields
        if (field.translatable) {
            contentFields.push(field);
        } else {
            propertyFields.push(field);
        }
        
        // Process field entries
        const entries = processField(field, formValues, languages);
        fieldEntries.push(...entries);
    });
    
    return {
        fieldEntries,
        contentFields,
        propertyFields
    };
}

/**
 * Gets the display name for a field type
 *
 * @param field - The field to get display name for
 * @returns Human-readable field type description
 */
export function getFieldTypeDisplayName(field: IPageField): string {
    if (field.translatable) {
        return `Content Field (${field.type})`;
    } else {
        return `Property Field (${field.type})`;
    }
}

/**
 * Validates field processing rules
 *
 * @param field - The field to validate
 * @returns Validation result with any warnings or errors
 */
export function validateFieldProcessing(field: IPageField): {
    isValid: boolean;
    warnings: string[];
    errors: string[];
} {
    const warnings: string[] = [];
    const errors: string[] = [];

    // CSS fields should typically be property fields
    if (field.type === 'css' && field.translatable) {
        warnings.push(`CSS field "${field.name}" has language-specific translations but might be better as a property field`);
    }

    // JSON fields are typically property fields
    if (field.type === 'json' && field.translatable) {
        warnings.push(`JSON field "${field.name}" has language-specific translations but might be better as a property field`);
    }

    return {
        isValid: errors.length === 0,
        warnings,
        errors
    };
}

/**
 * Initializes form values for fields, handling content vs property field loading correctly
 * Content fields populate based on language-specific translations
 * Property fields use their one stored value
 *
 * @param fields - Page fields from API
 * @param languages - Available languages
 * @returns Form values structure: Record<fieldName, Record<languageId, content>>
 */
export function initializeFieldFormValues(
    fields: IPageField[],
    languages: ILanguage[]
): Record<string, Record<number, string>> {
    const fieldsObject: Record<string, Record<number, string>> = {};

    // Initialize all fields with empty strings for all languages
    fields.forEach(field => {
        fieldsObject[field.name] = {};
        languages.forEach(language => {
            fieldsObject[field.name][language.id] = '';
        });
    });

    // Populate with actual field content from translations
    fields.forEach(field => {
        if (field.translatable) {
            // Content fields: populate based on actual language_id from translations
            field.translations.forEach((translation: IPageFieldTranslation) => {
                const language = languages.find(l => l.id === translation.language_id);
                if (language) {
                    fieldsObject[field.name][language.id] = translation.content || '';
                }
            });
        } else {
            // Property fields: the one stored value, replicated across languages for editing
            const propertyContent = field.value ?? '';

            fieldsObject[field.name][NO_LANGUAGE_FORM_KEY] = propertyContent;

            languages.forEach(language => {
                fieldsObject[field.name][language.id] = propertyContent;
            });
        }
    });

    return fieldsObject;
} 