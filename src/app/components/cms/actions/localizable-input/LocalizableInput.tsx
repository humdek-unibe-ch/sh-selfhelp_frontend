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

interface ILocalizableInputProps {
  label: string;
  placeholder?: string;
  /** A rich text (HTML) instead of one line. */
  multiline?: boolean;
  required?: boolean;
  value?: { [languageId: number]: string };
  onChange: (translations: { [languageId: number]: string }) => void;
  dataVariables?: Record<string, string>;
}

/** One text per language through `TextEntryInput`; a language without a text shows the default language's text greyed. */
export function LocalizableInput({
  label,
  placeholder,
  multiline = false,
  required = false,
  value = {},
  onChange,
  dataVariables,
}: ILocalizableInputProps) {
  const [activeLanguageId, setActiveLanguageId] = useState<string>('');
  const { languages, defaultLanguage: publicDefault } = usePublicLanguages();
  const defaultLanguage = publicDefault ?? languages[0];
  const activeLanguage = languages.find((language) => String(language.id) === activeLanguageId) ?? defaultLanguage;

  if (!activeLanguage) {
    return null;
  }
  const isDefault = defaultLanguage?.id === activeLanguage.id;

  return (
    <Stack gap="xs">
      <Group justify="space-between" align="flex-end">
        <Text size="sm" fw={500}>
          {label}
          {required && <span style={{ color: 'red' }}> *</span>}
        </Text>
        <LocaleTabBadges
          languages={languages.map((language) => ({
            id: language.id,
            language: language.language,
            locale: language.locale,
            hasTranslation: (value[language.id] ?? '').trim() !== '',
          }))}
          activeLanguageId={String(activeLanguage.id)}
          onActiveLanguageChange={setActiveLanguageId}
        />
      </Group>
      <TextEntryInput
        field={textField(
          label.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          label,
          placeholder || `Enter ${label.toLowerCase()} for ${activeLanguage.language}`,
          multiline ? 'textarea' : 'text',
        )}
        language={activeLanguage}
        value={value[activeLanguage.id] ?? ''}
        onChange={(next) => onChange({ ...value, [activeLanguage.id]: next })}
        inherited={defaultLanguage && !isDefault ? { language: defaultLanguage, value: value[defaultLanguage.id] ?? '' } : null}
        onReset={isDefault ? undefined : () => {
          const next = { ...value };
          delete next[activeLanguage.id];
          onChange(next);
        }}
        dataVariables={dataVariables}
      />
    </Stack>
  );
}
