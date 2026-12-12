/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import { Accordion, Alert, Badge, Button, Checkbox, Code, Group, Paper, Stack, Text, TextInput } from '@mantine/core';
import { IconDeviceFloppy, IconSearch } from '@tabler/icons-react';
import { useAdminSystemTexts } from '../../../../hooks/useAdminSystemTexts';
import type { ISystemTextAdminEntry } from '../../../../shared';
import { describeApiError } from '../../../../utils/api-error-texts';
import { PageHeader } from '../../shared/common/PageHeader';
import { HistoryActionIcon, RevisionHistoryModal } from '../../shared/history';
import { LocaleTabBadges } from '../shared/locale-tabs/LocaleTabBadges';
import { SystemTextEntryEditor } from './SystemTextEntryEditor';
import { useSystemTextEditing } from './useSystemTextEditing';

const AREA_TITLES: Record<string, string> = {
    server: 'Server messages',
    web: 'Website',
    mobile: 'Mobile app',
    mail: 'E-mails',
};
const AREA_ORDER = ['server', 'web', 'mobile', 'mail'];

export interface ISystemTextArea {
    /** `server`, `web`, `mobile`, `mail`, or `plugin:<id>`. */
    id: string;
    title: string;
    entries: ISystemTextAdminEntry[];
}

/** The texts grouped by area (the first key segment) and, for a plugin's texts, by plugin; core areas first. */
export function groupSystemTextsByArea(entries: readonly ISystemTextAdminEntry[]): ISystemTextArea[] {
    const areas = new Map<string, ISystemTextArea>();
    for (const entry of entries) {
        const id = entry.plugin_id ? `plugin:${entry.plugin_id}` : entry.key.split('.')[0];
        const title = entry.plugin_id ? `Plugin ${entry.plugin_id}` : (AREA_TITLES[id] ?? id);
        const area = areas.get(id) ?? { id, title, entries: [] };
        area.entries.push(entry);
        areas.set(id, area);
    }
    const rank = (id: string) => {
        const index = AREA_ORDER.indexOf(id);
        return index === -1 ? AREA_ORDER.length : index;
    };
    return [...areas.values()].sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
}

/**
 * The System texts screen: every text of the built-in catalogue (core and enabled plugins), grouped by area and plugin,
 * in the editing language (every language, the default included): its source, its override, "Reset to built-in".
 * Saves send only the changed entries. The history icon lists every saved change (`system_texts`). Read with
 * `admin.text.read`; without `admin.text.update` it is read only.
 */
export function SystemTextsPage() {
    const texts = useAdminSystemTexts();
    const entries = useMemo(() => texts.data?.entries ?? [], [texts.data]);
    const editing = useSystemTextEditing(entries);
    const { language, languages, canEdit } = editing;
    const [search, setSearch] = useState('');
    const [changedOnly, setChangedOnly] = useState(false);
    const [opened, setOpened] = useState<string[]>([]);
    const [historyOpen, setHistoryOpen] = useState(false);

    const visible = useMemo(() => {
        const needle = search.trim().toLowerCase();
        return entries.filter((entry) => {
            const value = entry.values.find((item) => item.language_id === language?.id);
            if (changedOnly && value?.source !== 'override') return false;
            if (needle === '') return true;
            return entry.key.toLowerCase().includes(needle) || (value?.value ?? '').toLowerCase().includes(needle);
        });
    }, [entries, search, changedOnly, language]);
    const areas = useMemo(() => groupSystemTextsByArea(visible), [visible]);
    // While searching every matching area is open; otherwise the areas the admin opened
    const openAreas = search.trim() !== '' ? areas.map((area) => area.id) : opened;

    return (
        <Stack gap="md">
            <PageHeader
                title="System texts"
                subtitle="The built-in texts of the website, the app, e-mails and server messages. Empty shows the built-in text."
            >
                <Group gap="sm">
                    <HistoryActionIcon itemLabel="system texts" onOpen={() => setHistoryOpen(true)} />
                    {language && languages.length > 1 ? (
                        <LocaleTabBadges
                            languages={languages.map((item) => ({ id: item.id, language: item.language, locale: item.locale }))}
                            activeLanguageId={String(language.id)}
                            onActiveLanguageChange={editing.setActiveLanguageId}
                        />
                    ) : null}
                    {canEdit ? (
                        <Button
                            leftSection={<IconDeviceFloppy size="1rem" />}
                            onClick={editing.handleSave}
                            disabled={editing.changes.length === 0}
                            loading={editing.isSaving}
                        >
                            {editing.changes.length > 0 ? `Save ${editing.changes.length} change${editing.changes.length === 1 ? '' : 's'}` : 'Save texts'}
                        </Button>
                    ) : null}
                </Group>
            </PageHeader>

            {!canEdit ? (
                <Alert color="gray">You may read the system texts; changing them needs the right to update system texts.</Alert>
            ) : null}
            {texts.isError ? <Alert color="red">{describeApiError(texts.error, 'The system texts could not be loaded.')}</Alert> : null}
            {editing.saveError ? (
                <Alert color="red" role="alert">
                    <Group justify="space-between" gap="sm">
                        <Text size="sm">{editing.saveError}</Text>
                        {editing.conflict ? <Button size="xs" variant="light" color="red" onClick={editing.reloadAfterConflict}>Reload texts</Button> : null}
                    </Group>
                </Alert>
            ) : null}

            <Paper withBorder radius="md" p="sm">
                <Group gap="md" align="center">
                    <TextInput
                        leftSection={<IconSearch size={14} />}
                        placeholder="Search key or text"
                        aria-label="Search system texts"
                        value={search}
                        onChange={(event) => setSearch(event.currentTarget.value)}
                        style={{ flex: 1, maxWidth: 420 }}
                    />
                    <Checkbox
                        label="Only changed texts"
                        checked={changedOnly}
                        onChange={(event) => setChangedOnly(event.currentTarget.checked)}
                    />
                    <Text size="sm" c="dimmed">{`${visible.length} of ${entries.length} texts`}</Text>
                </Group>
            </Paper>

            {texts.isLoading ? <Text size="sm">Loading system texts…</Text> : null}
            {!texts.isLoading && areas.length === 0 && entries.length > 0 ? <Text size="sm" c="dimmed">No text matches.</Text> : null}

            <Accordion multiple variant="separated" value={openAreas} onChange={setOpened}>
                {areas.map((area) => (
                    <Accordion.Item key={area.id} value={area.id} data-testid={`system-texts-area-${area.id}`}>
                        <Accordion.Control>
                            <Group gap="xs">
                                <Text fw={600}>{area.title}</Text>
                                <Badge variant="light" color="gray" size="sm">{area.entries.length}</Badge>
                            </Group>
                        </Accordion.Control>
                        <Accordion.Panel>
                            {openAreas.includes(area.id) ? (
                                <Stack gap="lg">
                                    {area.entries.map((entry) => (
                                        <SystemTextEntryEditor
                                            key={entry.key}
                                            entry={entry}
                                            editing={editing}
                                            title={entry.key}
                                            multiline={entry.format === 'text'}
                                            emailStyles={entry.key.startsWith('mail.')}
                                            caption={<Code>{entry.group}</Code>}
                                        />
                                    ))}
                                </Stack>
                            ) : null}
                        </Accordion.Panel>
                    </Accordion.Item>
                ))}
            </Accordion>
            <RevisionHistoryModal
                opened={historyOpen}
                onClose={() => setHistoryOpen(false)}
                kind="system_texts"
                itemId={null}
                title="History · system texts"
            />
        </Stack>
    );
}
