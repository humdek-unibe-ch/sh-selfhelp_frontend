/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Text } from '@mantine/core';
import type { ITranslationEntry } from '../../../../shared';
import { RichTextField } from '../shared/field-components/RichTextField';
import { TextInputWithMentions } from '../shared/field-components/TextInputWithMentions';
import { TextInputField } from '../shared/field-components/TextInputField';
import { MonacoEditorField } from '../shared/field-components/MonacoEditorField';
import classes from './TranslationEntriesTable.module.css';

const MAIL_CONFIG_KEYWORD = 'sh-mail-config';

interface ITranslationUnitEditorProps {
    entry: ITranslationEntry;
    value: string;
    onChange: (value: string) => void;
    disabled: boolean;
    dataVariables?: Record<string, string>;
    label?: string;
}

function fieldIdFromUnit(unitId: string): number {
    return (
        Math.abs(Array.from(unitId).reduce((acc, ch) => ((acc * 31) + ch.charCodeAt(0)) | 0, 0)) ||
        1
    );
}

/**
 * Target editor chosen by server `format` (K1a / K2a), then `field_type` for HTML.
 * `format: text` → plain input; `markdown` → Monaco markdown; `html` → mention or
 * rich editor by field type; field type `code` → Monaco (source, no tag tokens).
 */
export function TranslationUnitEditor({
    entry,
    value,
    onChange,
    disabled,
    dataVariables,
    label = 'Target',
}: ITranslationUnitEditorProps) {
    const format = entry.format;
    // A system text has no field type of its own; an HTML one (a mail body) is block markup, so it gets the rich
    // editor the System texts screen uses: the single-line editor would drop its tags and links.
    const fieldType = entry.kind === 'system' && format === 'html' ? 'textarea' : entry.field_type;
    const fieldId = fieldIdFromUnit(entry.unit_id);
    const emailStyles =
        entry.kind === 'page' &&
        entry.item_label === MAIL_CONFIG_KEYWORD &&
        fieldType === 'textarea';

    // Code is Monaco regardless of format (stored as plain source, format text).
    if (fieldType === 'code') {
        return (
            <div>
                <Text size="sm" fw={500} mb={4}>
                    {label}
                </Text>
                <div className={classes.monacoShell} data-testid="translation-editor-code">
                    <MonacoEditorField
                        fieldId={fieldId}
                        value={value}
                        onChange={onChange}
                        language="html"
                        height={200}
                        disabled={disabled}
                    />
                </div>
            </div>
        );
    }

    if (format === 'text') {
        return (
            <div data-testid="translation-editor-plain">
                <Text size="sm" fw={500} mb={4}>
                    {label}
                </Text>
                <TextInputField
                    fieldId={fieldId}
                    value={value}
                    onChange={onChange}
                    disabled={disabled}
                />
            </div>
        );
    }

    if (format === 'markdown' || fieldType === 'markdown') {
        return (
            <div>
                <Text size="sm" fw={500} mb={4}>
                    {label}
                </Text>
                <div className={classes.monacoShell} data-testid="translation-editor-markdown">
                    <MonacoEditorField
                        fieldId={fieldId}
                        value={value}
                        onChange={onChange}
                        language="markdown"
                        height={200}
                        disabled={disabled}
                    />
                </div>
            </div>
        );
    }

    // format === 'html': mention or rich editor by field_type (as FieldRenderer).
    if (fieldType === 'textarea') {
        return (
            <RichTextField
                fieldId={fieldId}
                value={value}
                onChange={onChange}
                disabled={disabled}
                label={label}
                dataVariables={dataVariables}
                maxVisibleRows={6}
                emailStyles={emailStyles}
            />
        );
    }

    if (fieldType === 'text' || fieldType === 'markdown-inline' || fieldType === 'email') {
        return (
            <div
                data-testid={
                    fieldType === 'markdown-inline'
                        ? 'translation-editor-inline'
                        : 'translation-editor-text'
                }
            >
                <TextInputWithMentions
                    fieldId={fieldId}
                    value={value}
                    onChange={onChange}
                    disabled={disabled}
                    label={label}
                    dataVariables={dataVariables}
                    enableRichTextShortcuts={fieldType === 'markdown-inline'}
                />
            </div>
        );
    }

    // Unknown HTML-backed types: rich text with variables.
    return (
        <RichTextField
            fieldId={fieldId}
            value={value}
            onChange={onChange}
            disabled={disabled}
            label={label}
            dataVariables={dataVariables}
            maxVisibleRows={4}
        />
    );
}
