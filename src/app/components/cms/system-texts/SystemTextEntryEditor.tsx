/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Group, Stack, Text } from '@mantine/core';
import { IconRestore } from '@tabler/icons-react';
import type { ISystemTextAdminEntry } from '../../../../shared';
import { TextEntryInput, inheritedPreview, textField } from '../shared/text-entry/TextEntryInput';
import { SystemTextSourceBadge } from './SystemTextSourceBadge';
import type { TSystemTextEditing } from './useSystemTextEditing';

interface ISystemTextEntryEditorProps {
    entry: ISystemTextAdminEntry;
    editing: TSystemTextEditing;
    /** The input's label ("Subject", or the key on the System texts screen). */
    title: string;
    /** A plain text of several lines (a `text`-format message). */
    multiline?: boolean;
    emailStyles?: boolean;
    dataVariables?: Record<string, string>;
    /** Shown above the input, left of the source badge (the key on the System texts screen). */
    caption?: React.ReactNode;
}

/**
 * One system text in the editing language: its source badge, its override in the shared text input (empty: the
 * built-in text, shown as placeholder), "Reset to built-in" (sends `content: null`), the placeholders it must keep, and
 * the server's refusal under it. Read only without `admin.text.update`.
 */
export function SystemTextEntryEditor({ entry, editing, title, multiline, emailStyles, dataVariables, caption }: ISystemTextEntryEditorProps) {
    const { language, defaultLanguage, canEdit, isSaving } = editing;
    if (!language) return null;
    const saved = entry.values.find((value) => value.language_id === language.id);
    const { current, unsaved } = editing.draftOf(entry, language.id);
    const rich = entry.format === 'html';
    const shipped = saved && saved.source !== 'override' ? saved.value : undefined;
    // A rich editor draws its placeholder unclipped: a whole mail body as raw markup spills over the cards below it
    const builtIn = rich && shipped !== undefined ? inheritedPreview(shipped) : shipped;
    return (
        <Stack gap={4} data-testid={`system-text-${entry.key}`}>
            <Group gap="xs" justify="space-between" wrap="nowrap">
                <Group gap="xs" wrap="nowrap">
                    {caption}
                    <SystemTextSourceBadge
                        source={saved?.source ?? null}
                        defaultLanguageName={defaultLanguage?.language ?? 'the default language'}
                        unsaved={unsaved}
                    />
                </Group>
                {canEdit && current !== null ? (
                    <Button
                        variant="subtle"
                        size="compact-xs"
                        color="gray"
                        leftSection={<IconRestore size={12} />}
                        onClick={() => editing.setDraft(entry.key, language.id, null)}
                        aria-label={title === entry.key ? `Reset ${entry.key} to built-in` : `Reset ${title} of ${entry.key} to built-in`}
                    >
                        Reset to built-in
                    </Button>
                ) : null}
            </Group>
            <TextEntryInput
                field={textField(entry.key.replace(/\./g, '_'), title, builtIn, rich ? 'textarea' : 'text')}
                language={language}
                value={current ?? ''}
                onChange={(next) => editing.setDraft(entry.key, language.id, next === '' ? null : next)}
                multiline={!rich && multiline}
                emailStyles={rich && emailStyles}
                dataVariables={dataVariables}
                error={editing.errorOf(entry.key, language.id)}
                disabled={!canEdit || isSaving}
            />
            {entry.required_placeholders.length > 0 ? (
                <Text size="xs" c="dimmed">
                    Must keep: {entry.required_placeholders.map((name) => `{{${name}}}`).join(', ')}
                </Text>
            ) : null}
        </Stack>
    );
}
