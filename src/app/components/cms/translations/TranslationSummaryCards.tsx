/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Badge, Card, Group, SimpleGrid, Stack, Text } from '@mantine/core';
import type { ITranslationSummary } from '../../../../shared';
import { TRANSLATION_KIND_LABELS } from './translation-kinds';

interface ITranslationSummaryCardsProps {
    summary: ITranslationSummary | undefined;
    selectedLanguageId: number | null;
    onSelectLanguage: (languageId: number) => void;
}

/**
 * One card per target language with missing/total per kind (C4); the effective default is listed
 * when it has system or global units, the only kinds whose default text is edited here.
 */
export function TranslationSummaryCards({
    summary,
    selectedLanguageId,
    onSelectLanguage,
}: ITranslationSummaryCardsProps) {
    if (!summary || summary.languages.length === 0) {
        return (
            <Text size="sm" c="dimmed" data-testid="translation-summary-empty">
                No languages need translation (or none of their items are readable).
            </Text>
        );
    }

    return (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md" data-testid="translation-summary-cards">
            {summary.languages.map((lang) => {
                const missing = lang.kinds.reduce((sum, k) => sum + k.missing, 0);
                const total = lang.kinds.reduce((sum, k) => sum + k.total, 0);
                const selected = selectedLanguageId === lang.language_id;
                return (
                    <Card
                        key={lang.language_id}
                        withBorder
                        padding="md"
                        radius="md"
                        style={{
                            cursor: 'pointer',
                            outline: selected ? '2px solid var(--mantine-color-blue-5)' : undefined,
                        }}
                        onClick={() => onSelectLanguage(lang.language_id)}
                        data-testid={`translation-summary-${lang.language_id}`}
                    >
                        <Stack gap="xs">
                            <Group justify="space-between" align="flex-start">
                                <div>
                                    <Text fw={600}>{lang.language}</Text>
                                    <Text size="xs" c="dimmed">
                                        {lang.locale}
                                    </Text>
                                </div>
                                <Badge color={missing > 0 ? 'orange' : 'green'} variant="light">
                                    {missing} missing / {total}
                                </Badge>
                            </Group>
                            <Group gap="xs">
                                {lang.kinds.map((kind) => (
                                    <Badge key={kind.kind} variant="outline" size="sm">
                                        {TRANSLATION_KIND_LABELS[kind.kind] ?? kind.kind}: {kind.missing}/{kind.total}
                                    </Badge>
                                ))}
                            </Group>
                        </Stack>
                    </Card>
                );
            })}
        </SimpleGrid>
    );
}
