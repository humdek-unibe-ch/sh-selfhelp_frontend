/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Stack, Text, Textarea } from '@mantine/core';
import { IconRestore } from '@tabler/icons-react';
import { FieldRenderer, type IFieldData } from '../field-renderer/FieldRenderer';
import type { ISectionDataTableInfo } from '../../../../../types/responses/admin/admin.types';

export interface ITextEntryLanguage {
    id: number;
    language: string;
    locale?: string;
}

export interface ITextEntryInheritedText {
    /** The language the visitor falls back to when the editing language has no text (the effective default). */
    language: ITextEntryLanguage;
    /** Its text; empty: there is nothing to inherit. */
    value: string;
}

export interface ITextEntryInputProps {
    /**
     * The field the text belongs to. Its type picks the control: a plain input (`text`), the Markdown editor
     * (`markdown`), the rich / mention editor (`textarea`) or the asset picker of a localized image
     * (`select-image`); the label, the help and the `{{` variable completion come with it.
     */
    field: IFieldData;
    /** The editing language: one language switch drives every text input of a section. */
    language: ITextEntryLanguage;
    /** The text of the editing language; empty: this language has none. */
    value: string;
    onChange: (value: string) => void;
    /** The text visitors of the editing language see while it has none; shown greyed under the control. */
    inherited?: ITextEntryInheritedText | null;
    /** Removes the text of the editing language so the inherited one shows again; leave out for the default language. */
    onReset?: () => void;
    dataVariables?: Record<string, string>;
    /** A plain text of several lines (no markup, e.g. a `text`-format system text): a plain growing textarea. */
    multiline?: boolean;
    /** The e-mail style presets of the rich editor (a mail body). */
    emailStyles?: boolean;
    /** A refusal of the server for this text (e.g. a missing `{{placeholder}}`), shown under the control. */
    error?: string | null;
    className?: string;
    disabled?: boolean;
    sectionId?: number | null;
    styleName?: string;
    ownedDataTable?: ISectionDataTableInfo | null;
}

/**
 * The field of a text that is not a section field (a menu label, an alt text): `type` picks the control (`text` plain,
 * `textarea` rich / HTML), `placeholder` shows while it is empty.
 */
export function textField(name: string, title: string, placeholder?: string, type: 'text' | 'textarea' = 'text', help?: string): IFieldData {
    return { id: 0, name, title, type, default_value: placeholder ?? null, help: help ?? null, translations: [] };
}

/** Longest inherited text shown greyed; the rest is cut with an ellipsis. */
const INHERITED_PREVIEW_LENGTH = 160;

/** A text for one line of grey help: markup removed, white space collapsed, cut at the preview length. */
export function inheritedPreview(text: string): string {
    const plain = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return plain.length > INHERITED_PREVIEW_LENGTH ? `${plain.slice(0, INHERITED_PREVIEW_LENGTH)}…` : plain;
}

/**
 * The one text input of the section inspector: it edits one text (one key of one owner) in the editing language.
 *
 * One behaviour, several controls: the translation behaviour is shared and the control inside follows the field's
 * format (plain input, Markdown editor, rich editor, asset picker; see {@link ITextEntryInputProps.field}).
 *  - the editing language comes from the caller, so one language switch drives every input;
 *  - while the editing language has no text the inherited text (the effective default language) shows greyed, so the
 *    author sees what visitors get;
 *  - a language that has a text can be reset, which removes the text and brings the inherited one back.
 */
export function TextEntryInput({
    field,
    language,
    value,
    onChange,
    inherited = null,
    onReset,
    dataVariables,
    multiline = false,
    emailStyles,
    error = null,
    className,
    disabled = false,
    sectionId,
    styleName,
    ownedDataTable,
}: ITextEntryInputProps): React.ReactElement {
    const missing = value.trim() === '';
    const inheritedText = inherited && inherited.language.id !== language.id ? inherited.value.trim() : '';
    const showInherited = missing && inheritedText !== '' && inherited !== null;
    const showReset = !missing && onReset !== undefined && inherited !== null && inherited.language.id !== language.id;

    return (
        <Stack gap={4} data-testid={`text-entry-${field.name}`}>
            {multiline ? (
                <Textarea
                    label={field.title ?? field.name}
                    description={field.help ?? undefined}
                    placeholder={field.default_value ?? undefined}
                    value={value}
                    onChange={(event) => onChange(event.currentTarget.value)}
                    autosize
                    minRows={2}
                    className={className}
                    disabled={disabled}
                />
            ) : (
                <FieldRenderer
                    field={field}
                    value={value}
                    onChange={(next) => onChange(String(next))}
                    languageId={language.id}
                    locale={language.locale}
                    className={className}
                    dataVariables={dataVariables}
                    disabled={disabled}
                    sectionId={sectionId}
                    styleName={styleName}
                    ownedDataTable={ownedDataTable}
                    emailStyles={emailStyles}
                />
            )}
            {error ? (
                <Text size="xs" c="red" role="alert" data-testid="text-entry-error">
                    {error}
                </Text>
            ) : null}
            {showInherited && inherited ? (
                <Text size="xs" c="dimmed" fs="italic" data-testid="text-entry-inherited" aria-live="polite">
                    {language.language} has no text: visitors see the {inherited.language.language} text
                    {' '}“{inheritedPreview(inherited.value)}”
                </Text>
            ) : null}
            {showReset && inherited ? (
                <Button
                    variant="subtle"
                    size="compact-xs"
                    color="gray"
                    leftSection={<IconRestore size={12} />}
                    onClick={onReset}
                    disabled={disabled}
                    style={{ alignSelf: 'flex-start' }}
                    aria-label={`Reset ${field.title ?? field.name} in ${language.language}`}
                >
                    Use the {inherited.language.language} text
                </Button>
            ) : null}
        </Stack>
    );
}