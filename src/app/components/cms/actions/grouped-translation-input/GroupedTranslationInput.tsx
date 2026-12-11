/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState } from 'react';
import { Group, Stack, Text } from '@mantine/core';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { LocaleTabBadges } from '../../shared/locale-tabs/LocaleTabBadges';
import { TextEntryInput, textField } from '../../shared/text-entry/TextEntryInput';

interface IGroupedTranslationInputProps {
  subjectValue?: { [languageId: number]: string };
  bodyValue?: { [languageId: number]: string };
  subjectPlaceholder?: string;
  bodyPlaceholder?: string;
  /** Per-language placeholder hints; the active language's entry takes precedence over the single string. */
  subjectPlaceholders?: { [languageId: number]: string };
  bodyPlaceholders?: { [languageId: number]: string };
  onSubjectChange: (translations: { [languageId: number]: string }) => void;
  onBodyChange: (translations: { [languageId: number]: string }) => void;
  required?: boolean;
  /**
   * Interpolation `{{ }}` picker variables (token => label) for the subject +
   * body editors — `recipient.*`, `record.*`, `system.*`, `globals.*` for the
   * action (issue #56 v2).
   */
  dataVariables?: Record<string, string>;
}

/** The texts of one language removed, so the default language's text applies again. */
function withoutLanguage(texts: { [languageId: number]: string }, languageId: number): { [languageId: number]: string } {
  const next = { ...texts };
  delete next[languageId];
  return next;
}

/**
 * The subject and body of a notification: one language switch drives both `TextEntryInput`s; a language without a
 * text shows the default language's text greyed.
 */
export function GroupedTranslationInput({
  subjectValue = {},
  bodyValue = {},
  subjectPlaceholder,
  bodyPlaceholder,
  subjectPlaceholders,
  bodyPlaceholders,
  onSubjectChange,
  onBodyChange,
  required = false,
  dataVariables,
}: IGroupedTranslationInputProps) {
  const [activeLanguageId, setActiveLanguageId] = useState<string>('');
  const { languages, defaultLanguage: publicDefault } = usePublicLanguages();
  const defaultLanguage = publicDefault ?? languages[0];
  const activeLanguage = languages.find((language) => String(language.id) === activeLanguageId) ?? defaultLanguage;

  const hasText = (texts: { [languageId: number]: string }, languageId: number) => (texts[languageId] ?? '').trim() !== '';
  const subjectMissing = languages.some((language) => !hasText(subjectValue, language.id));
  const bodyMissing = languages.some((language) => !hasText(bodyValue, language.id));

  if (!activeLanguage) {
    return null;
  }
  const isDefault = defaultLanguage?.id === activeLanguage.id;
  const inherited = (texts: { [languageId: number]: string }) =>
    defaultLanguage && !isDefault ? { language: defaultLanguage, value: texts[defaultLanguage.id] ?? '' } : null;

  return (
    <Stack gap="xs">
      <Group justify="space-between" align="flex-end">
        <Text size="sm" fw={500}>
          Content Translations
          {required && <span style={{ color: 'red' }}> *</span>}
        </Text>
        <LocaleTabBadges
          languages={languages.map((language) => ({
            id: language.id,
            language: language.language,
            locale: language.locale,
            hasTranslation: hasText(subjectValue, language.id) || hasText(bodyValue, language.id),
          }))}
          activeLanguageId={String(activeLanguage.id)}
          onActiveLanguageChange={setActiveLanguageId}
        />
      </Group>

      <TextEntryInput
        field={textField(
          'subject',
          'Subject',
          subjectPlaceholders?.[activeLanguage.id] || subjectPlaceholder || `Enter subject for ${activeLanguage.language}`,
        )}
        language={activeLanguage}
        value={subjectValue[activeLanguage.id] ?? ''}
        onChange={(value) => onSubjectChange({ ...subjectValue, [activeLanguage.id]: value })}
        inherited={inherited(subjectValue)}
        onReset={isDefault ? undefined : () => onSubjectChange(withoutLanguage(subjectValue, activeLanguage.id))}
        dataVariables={dataVariables}
      />
      <TextEntryInput
        field={textField(
          'body',
          'Body',
          bodyPlaceholders?.[activeLanguage.id] || bodyPlaceholder || `Enter body content for ${activeLanguage.language}`,
          'textarea',
        )}
        language={activeLanguage}
        value={bodyValue[activeLanguage.id] ?? ''}
        onChange={(value) => onBodyChange({ ...bodyValue, [activeLanguage.id]: value })}
        inherited={inherited(bodyValue)}
        onReset={isDefault ? undefined : () => onBodyChange(withoutLanguage(bodyValue, activeLanguage.id))}
        dataVariables={dataVariables}
      />

      {(subjectMissing || bodyMissing) && (
        <Text size="xs" c="dimmed">
          A language without a text sends the {defaultLanguage?.language ?? 'default'} text.
        </Text>
      )}
    </Stack>
  );
}
