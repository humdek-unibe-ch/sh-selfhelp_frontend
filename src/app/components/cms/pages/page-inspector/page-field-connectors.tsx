/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import React, { useCallback } from 'react';
import { FieldRenderer, type IFieldData } from '../../shared/field-renderer/FieldRenderer';
import { usePageFormStore } from '../../../../store/pageFormStore';
import { type IPageField } from '../../../../../types/common/pages.type';
import { NO_LANGUAGE_FORM_KEY } from '../../../../../utils/field-processing.utils';

interface IPageContentFieldProps {
    field: IPageField;
    languageId: number;
    locale?: string;
    dataVariables?: Record<string, string>;
    className?: string;
    disabled?: boolean;
}

export const PageContentField = React.memo(function PageContentField({
    field,
    languageId,
    locale,
    dataVariables,
    className,
    disabled = false
}: IPageContentFieldProps) {
    const value = usePageFormStore(
        (state) => state.fields[field.name]?.[languageId] ?? ''
    );

    const setContentField = usePageFormStore((state) => state.setContentField);

    const handleChange = useCallback((newValue: string | boolean) => {
        setContentField(field.name, languageId, String(newValue));
    }, [field.name, languageId, setContentField]);

    const fieldData: IFieldData = {
        id: field.id,
        name: field.name,
        title: field.title,
        type: field.type,
        default_value: field.default_value,
        help: field.help,
        disabled,
        translatable: field.translatable,
        value: field.value,
        config: field.config,
        translations: field.translations || []
    };

    return (
        <FieldRenderer
            key={`${field.id}-${languageId}`}
            field={fieldData}
            value={value}
            onChange={handleChange}
            locale={locale}
            className={className}
            dataVariables={dataVariables}
            disabled={disabled}
        />
    );
});

/**
 * Page PROPERTY fields (not translatable) are NOT language-specific: the backend
 * stores a single value without a language (`PropertyStore`). The editor MUST read
 * and write the one form key of such a value ({@link NO_LANGUAGE_FORM_KEY}),
 * otherwise an edit lands under a content language and the save (which only
 * serialises that key for a property) silently drops it. So this component is
 * pinned to that key and never takes a `languageId`.
 */

interface IPagePropertyFieldProps {
    field: IPageField;
    dataVariables?: Record<string, string>;
    className?: string;
}

export const PagePropertyField = React.memo(function PagePropertyField({
    field,
    dataVariables,
    className
}: IPagePropertyFieldProps) {
    const value = usePageFormStore(
        (state) => state.fields[field.name]?.[NO_LANGUAGE_FORM_KEY] ?? ''
    );

    const setContentField = usePageFormStore((state) => state.setContentField);

    const handleChange = useCallback((newValue: string | boolean) => {
        setContentField(field.name, NO_LANGUAGE_FORM_KEY, String(newValue));
    }, [field.name, setContentField]);

    const fieldData: IFieldData = {
        id: field.id,
        name: field.name,
        title: field.title,
        type: field.type,
        default_value: field.default_value,
        help: field.help,
        translatable: field.translatable,
        value: field.value,
        config: field.config,
        translations: field.translations || []
    };

    return (
        <FieldRenderer
            key={`${field.id}-property`}
            field={fieldData}
            value={value}
            onChange={handleChange}
            className={className}
            dataVariables={dataVariables}
        />
    );
});
