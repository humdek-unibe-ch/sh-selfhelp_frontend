/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo } from 'react';
import { Alert, Button, Card, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { IconDeviceFloppy, IconDeviceMobile, IconMail } from '@tabler/icons-react';
import { useAdminSystemTexts } from '../../../../../hooks/useAdminSystemTexts';
import { describeApiError } from '../../../../../utils/api-error-texts';
import { LocaleTabBadges } from '../../shared/locale-tabs/LocaleTabBadges';
import { SystemTextEntryEditor } from '../../system-texts/SystemTextEntryEditor';
import { useSystemTextEditing } from '../../system-texts/useSystemTextEditing';
import { CONFIG_PAGE_SYSTEM_TEXTS, MAIL_CONFIG_KEYWORD, groupSystemTexts, systemTextMember, type TConfigGroupIcon } from './configurationFieldGroups';

const MEMBER_TITLES: Record<string, string> = {
    subject: 'Subject',
    body: 'Body',
    title: 'Title',
    text: 'Message',
    checking: 'Checking line',
    store_button: 'Store button',
    try_again_button: 'Try again button',
    dismiss_button: 'Dismiss button',
};

function memberTitle(key: string): string {
    const member = systemTextMember(key);
    return MEMBER_TITLES[member] ?? member.replace(/_/g, ' ');
}

function groupIcon(icon: TConfigGroupIcon) {
    return icon === 'mobile'
        ? <IconDeviceMobile size={18} color="var(--mantine-color-blue-6)" />
        : <IconMail size={18} color="var(--mantine-color-blue-6)" />;
}

/**
 * The system texts of a configuration page in place (`sh-mail-config`: the mail texts, `sh-mobile-config`: the app's
 * update texts). They are not fields of the page: each is a system text of the catalogue, edited in the editing language
 * as an override (`PUT /admin/texts/system`); "Reset to built-in" removes the override. Read only without
 * `admin.text.update`.
 */
export function ConfigSystemTextsPanel({ keyword, dataVariables }: { keyword: string; dataVariables?: Record<string, string> }) {
    const config = CONFIG_PAGE_SYSTEM_TEXTS[keyword];
    const texts = useAdminSystemTexts(config !== undefined);
    const entries = useMemo(() => texts.data?.entries ?? [], [texts.data]);
    const groups = useMemo(() => groupSystemTexts(keyword, entries) ?? [], [keyword, entries]);
    const pageEntries = useMemo(() => groups.flatMap((group) => group.entries), [groups]);
    const editing = useSystemTextEditing(pageEntries);
    const { language, languages, canEdit } = editing;

    if (!config) {
        return null;
    }

    return (
        <Card shadow="sm" withBorder radius="md" data-testid="config-system-texts">
            <Stack gap="md">
                <Group justify="space-between" align="center">
                    <Group gap="sm">
                        {groupIcon(config.icon)}
                        <Title order={4}>{config.title}</Title>
                    </Group>
                    <Group gap="sm">
                        {language && languages.length > 1 ? (
                            <LocaleTabBadges
                                languages={languages.map((item) => ({ id: item.id, language: item.language, locale: item.locale }))}
                                activeLanguageId={String(language.id)}
                                onActiveLanguageChange={editing.setActiveLanguageId}
                            />
                        ) : null}
                        {canEdit ? (
                            <Button
                                size="xs"
                                leftSection={<IconDeviceFloppy size="1rem" />}
                                onClick={editing.handleSave}
                                disabled={editing.changes.length === 0}
                                loading={editing.isSaving}
                            >
                                Save texts
                            </Button>
                        ) : null}
                    </Group>
                </Group>
                <Text size="sm" c="dimmed">
                    {`These are system texts: empty shows the built-in text. They are live at once, in the language of each ${
                        config.icon === 'mobile' ? 'app user' : 'recipient'
                    }.`}
                    {canEdit ? '' : ' You may read them; changing them needs the right to update system texts.'}
                </Text>
                {texts.isError ? <Alert color="red">{describeApiError(texts.error, 'The texts could not be loaded.')}</Alert> : null}
                {editing.saveError ? (
                    <Alert color="red" role="alert">
                        <Group justify="space-between" gap="sm">
                            <Text size="sm">{editing.saveError}</Text>
                            {editing.conflict ? <Button size="xs" variant="light" color="red" onClick={editing.reloadAfterConflict}>Reload texts</Button> : null}
                        </Group>
                    </Alert>
                ) : null}
                {texts.isLoading ? <Text size="sm">Loading texts…</Text> : null}
                <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md" verticalSpacing="md">
                    {groups.map((group) => (
                        <Paper key={group.prefix} withBorder radius="md" p="md" data-testid={`config-text-group-${group.prefix}`}>
                            <Text fw={600} size="sm" mb="sm">{group.title}</Text>
                            <Stack gap="md">
                                {group.entries.map((entry) => (
                                    <SystemTextEntryEditor
                                        key={entry.key}
                                        entry={entry}
                                        editing={editing}
                                        title={memberTitle(entry.key)}
                                        multiline={systemTextMember(entry.key) === 'text'}
                                        emailStyles={keyword === MAIL_CONFIG_KEYWORD}
                                        dataVariables={dataVariables}
                                    />
                                ))}
                            </Stack>
                        </Paper>
                    ))}
                </SimpleGrid>
            </Stack>
        </Card>
    );
}
