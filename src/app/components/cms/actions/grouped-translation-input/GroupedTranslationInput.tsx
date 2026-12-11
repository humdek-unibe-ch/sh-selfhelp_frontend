/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useId, useState } from 'react';
import { Group, Stack, Text, Badge } from '@mantine/core';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { FieldLabelContext } from '../../../shared/common/field-label-context';
import { RichTextField } from '../../shared/field-components/RichTextField';
import { TextInputWithMentions } from '../../shared/field-components/TextInputWithMentions';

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
  const [activeLanguage, setActiveLanguage] = useState<string>('');
  const subjectLabelId = useId();
  const bodyLabelId = useId();
  const { languages: languagesData } = usePublicLanguages();

  // Get translation status for all languages
  const languagesWithStatus = languagesData?.map(language => {
    const hasSubjectTranslation = !!(subjectValue[language.id] && subjectValue[language.id].trim());
    const hasBodyTranslation = !!(bodyValue[language.id] && bodyValue[language.id].trim());
    const hasAnyTranslation = hasSubjectTranslation || hasBodyTranslation;

    return {
      id: language.id,
      locale: language.locale,
      language: language.language,
      hasSubjectTranslation,
      hasBodyTranslation,
      hasAnyTranslation
    };
  }) || [];

  // Auto-select first language once languages load. Render-phase update: the
  // `!activeLanguage` guard makes it run once, replacing the previous effect.
  if (languagesWithStatus.length > 0 && !activeLanguage) {
    setActiveLanguage(languagesWithStatus[0].id.toString());
  }

  const handleSubjectChange = (value: string) => {
    const languageId = parseInt(activeLanguage);
    const newTranslations = { ...subjectValue, [languageId]: value };
    onSubjectChange(newTranslations);
  };

  const handleBodyChange = (value: string) => {
    const languageId = parseInt(activeLanguage);
    const newTranslations = { ...bodyValue, [languageId]: value };
    onBodyChange(newTranslations);
  };

  const activeLanguageData = languagesWithStatus.find(lang => lang.id.toString() === activeLanguage);

  const subjectMissing = languagesWithStatus.some(s => !s.hasSubjectTranslation);
  const bodyMissing = languagesWithStatus.some(s => !s.hasBodyTranslation);

  return (
    <Stack gap="xs">
      <Group justify="space-between" align="flex-end">
        <Text size="sm" fw={500}>
          Content Translations
          {required && <span style={{ color: 'red' }}> *</span>}
        </Text>

        <Group gap={4}>
          {languagesWithStatus.map(language => (
            <Badge
              key={language.id}
              size="xs"
              variant={activeLanguage === language.id.toString() ? "filled" : language.hasAnyTranslation ? "light" : "outline"}
              color={activeLanguage === language.id.toString() ? "blue" : language.hasAnyTranslation ? "green" : "gray"}
              style={{
                cursor: 'pointer',
                minWidth: 24,
                textAlign: 'center',
                fontWeight: activeLanguage === language.id.toString() ? 600 : 400
              }}
              onClick={() => setActiveLanguage(language.id.toString())}
            >
              {language.locale}
            </Badge>
          ))}
        </Group>
      </Group>

      {activeLanguageData && (
        <Stack gap="md">
          {/* Subject Field */}
          <Stack gap="xs">
            <Text id={subjectLabelId} size="sm" fw={500}>
              Subject
              {!activeLanguageData.hasSubjectTranslation && (
                <span style={{ color: 'red', marginLeft: 8 }}>•</span>
              )}
            </Text>
            <FieldLabelContext.Provider value={{ id: subjectLabelId, text: 'Subject' }}>
              <TextInputWithMentions
                fieldId={parseInt(activeLanguage) * 1000 + 1}
                value={subjectValue[activeLanguageData.id] || ''}
                onChange={handleSubjectChange}
                placeholder={subjectPlaceholders?.[activeLanguageData.id] || subjectPlaceholder || `Enter subject for ${activeLanguageData.language}`}
                required={required}
                dataVariables={dataVariables}
              />
            </FieldLabelContext.Provider>
          </Stack>

          {/* Body Field */}
          <Stack gap="xs">
            <Text id={bodyLabelId} size="sm" fw={500}>
              Body
              {!activeLanguageData.hasBodyTranslation && (
                <span style={{ color: 'red', marginLeft: 8 }}>•</span>
              )}
            </Text>
            <FieldLabelContext.Provider value={{ id: bodyLabelId, text: 'Body' }}>
              <RichTextField
                fieldId={parseInt(activeLanguage) * 1000 + 2} // Unique field ID
                value={bodyValue[activeLanguageData.id] || ''}
                onChange={handleBodyChange}
                placeholder={bodyPlaceholders?.[activeLanguageData.id] || bodyPlaceholder || `Enter body content for ${activeLanguageData.language}`}
                label=""
                required={required}
                dataVariables={dataVariables}
              />
            </FieldLabelContext.Provider>
          </Stack>
        </Stack>
      )}

      {(subjectMissing || bodyMissing) && (
        <Group gap="md">
          {subjectMissing && (
            <Text size="xs" c="orange">
              ⚠️ Some languages are missing subject translations
            </Text>
          )}
          {bodyMissing && (
            <Text size="xs" c="orange">
              ⚠️ Some languages are missing body translations
            </Text>
          )}
        </Group>
      )}
    </Stack>
  );
}
