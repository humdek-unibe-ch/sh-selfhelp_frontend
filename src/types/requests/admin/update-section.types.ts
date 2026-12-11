/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Request interface for updating an existing section
 * Based on backend JSON schema validation requirements
 */

/**
 * Content field update structure for translatable fields (a text per language)
 */
export interface IUpdateSectionContentField {
    /** ID of the field to update */
    fieldId: number;
    
    /** ID of the language for the field content */
    languageId: number;
    
    /** Content value of the field */
    value: string | null;
}

/**
 * Property field update structure for non-translatable fields (one value for everybody; the five settings condition, data_config, css, css_mobile and debug included)
 */
export interface IUpdateSectionPropertyField {
    /** ID of the field to update */
    fieldId: number;
    
    /** Property value of the field */
    value: string | boolean | number | null;
}

/**
 * Text of one item of a structured property (an option's label), written after the property is stored
 */
export interface IUpdateSectionItemText {
    /** ID of the structured property field (options, list_columns, ...) */
    fieldId: number;

    /** The lasting id of the item (an option's value) */
    itemId: string;

    /** The id of the child item (a choice of a list control); left out for the item itself */
    childId?: string;

    /** The text member of the item; left out for its first (usually only) text */
    part?: string | null;

    /** ID of the language of the text */
    languageId: number;

    /** The text; an empty text removes it */
    value: string | null;
}

/**
 * Main update section request structure
 * Matches backend JSON schema exactly
 */
export interface IUpdateSectionRequest {
    /** Optional section name update */
    sectionName?: string;

    /** List of texts to update: translatable fields, one entry per field and language */
    contentFields: IUpdateSectionContentField[];

    /** List of property values to update: fields that are not translatable, the five settings included */
    propertyFields: IUpdateSectionPropertyField[];

    /** Texts of the items of structured properties (option labels) */
    itemTexts?: IUpdateSectionItemText[];
}

/**
 * Variables for the section update mutation
 */
export interface IUpdateSectionMutationVariables {
    pageId: number;
    sectionId: number;
    sectionData: IUpdateSectionRequest;
}
