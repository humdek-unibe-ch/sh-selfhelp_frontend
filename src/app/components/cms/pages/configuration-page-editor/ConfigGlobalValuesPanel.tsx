/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ActionIcon, Alert, Badge, Button, Card, Code, Group, Paper, Stack, Text, TextInput, Title, Tooltip } from '@mantine/core';
import { IconDeviceFloppy, IconPlus, IconRestore, IconTrash, IconVariable } from '@tabler/icons-react';
import { useAdminGlobalTexts, useSaveGlobalTexts } from '../../../../../hooks/useAdminGlobalTexts';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import type { IGlobalTextEntry, IGlobalTextsSaveEntry } from '../../../../../shared';
import { describeApiError, isApiErrorCode } from '../../../../../utils/api-error-texts';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { LocaleTabBadges } from '../../shared/locale-tabs/LocaleTabBadges';
import { TextEntryInput, textField } from '../../shared/text-entry/TextEntryInput';
import { HistoryActionIcon, RevisionHistoryModal } from '../../../shared/history';

/** The name rule of the server (`IGlobalTextsSaveEntry.key`). */
const GLOBAL_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,99}$/;

const TEXT_CHANGED_MESSAGE = 'Someone else changed these values since you opened them. Reload, then make your change again.';

/** Edits not saved yet: variable -> language id -> the new text ('' : the language has none). */
type TDrafts = Record<string, Record<number, string>>;

function savedText(entry: IGlobalTextEntry | undefined, languageId: number): string {
    return entry?.texts.find((text) => text.language_id === languageId)?.content ?? '';
}

/**
 * The entries to send: every draft that differs from the saved text (an emptied text is `content: null`), and for a
 * deleted variable `content: null` in every language it has a text. Each carries the `content_hash` of the text shown
 * as `seen_hash` (`''` for a language without text); the server refuses with `409 text_changed` when it changed since.
 */
export function changedGlobalEntries(entries: readonly IGlobalTextEntry[], drafts: TDrafts, deleted: ReadonlySet<string>): IGlobalTextsSaveEntry[] {
    const byKey = new Map(entries.map((entry) => [entry.key, entry]));
    const changes: IGlobalTextsSaveEntry[] = [];
    for (const key of deleted) {
        for (const text of byKey.get(key)?.texts ?? []) {
            changes.push({ key, language_id: text.language_id, content: null, seen_hash: text.content_hash });
        }
    }
    for (const [key, byLanguage] of Object.entries(drafts)) {
        if (deleted.has(key)) continue;
        for (const [languageId, draft] of Object.entries(byLanguage)) {
            const saved = savedText(byKey.get(key), Number(languageId));
            if (draft !== saved) {
                const seenHash = byKey.get(key)?.texts.find((text) => text.language_id === Number(languageId))?.content_hash ?? '';
                changes.push({ key, language_id: Number(languageId), content: draft === '' ? null : draft, seen_hash: seenHash });
            }
        }
    }
    return changes;
}

/**
 * The global values on `sh-global-values`: each variable (`{{globals.<name>}}`) with its text in the editing language,
 * the default language shown greyed while a language has none. "Add" names a new variable; it is stored with its first
 * text. "Delete" removes the text in every language. Saves send only changed texts (`PUT /admin/texts/global`). Read
 * only without `admin.text.update`.
 */
export function ConfigGlobalValuesPanel() {
    const { permissionChecker } = useAuthUser();
    const canEdit = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_TEXT_UPDATE) ?? false;
    const { languages, defaultLanguage: publicDefault } = usePublicLanguages();
    const defaultLanguage = publicDefault ?? languages[0];
    const [activeLanguageId, setActiveLanguageId] = useState('');
    const language = languages.find((item) => String(item.id) === activeLanguageId) ?? defaultLanguage;
    const queryClient = useQueryClient();
    const globals = useAdminGlobalTexts();
    const save = useSaveGlobalTexts();
    const [drafts, setDrafts] = useState<TDrafts>({});
    const [added, setAdded] = useState<string[]>([]);
    const [deleted, setDeleted] = useState<Set<string>>(new Set());
    const [newName, setNewName] = useState('');
    const [saveError, setSaveError] = useState<string | null>(null);
    const [conflict, setConflict] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);

    const entries = useMemo(() => globals.data?.entries ?? [], [globals.data]);
    const byKey = useMemo(() => new Map(entries.map((entry) => [entry.key, entry])), [entries]);
    const keys = useMemo(() => [...entries.map((entry) => entry.key), ...added.filter((key) => !byKey.has(key))], [entries, added, byKey]);
    const changes = useMemo(() => changedGlobalEntries(entries, drafts, deleted), [entries, drafts, deleted]);

    const trimmedName = newName.trim();
    const nameError = trimmedName === ''
        ? null
        : !GLOBAL_NAME_PATTERN.test(trimmedName)
            ? 'Letters, digits and _ only; not starting with a digit; at most 100 characters.'
            : keys.includes(trimmedName)
                ? 'This variable exists already.'
                : null;

    const setDraft = (key: string, languageId: number, value: string) => {
        setDrafts((current) => ({ ...current, [key]: { ...current[key], [languageId]: value } }));
    };

    const addVariable = () => {
        if (trimmedName === '' || nameError !== null) return;
        setAdded((current) => [...current, trimmedName]);
        setNewName('');
    };

    const toggleDelete = (key: string) => {
        if (!byKey.has(key)) {
            setAdded((current) => current.filter((item) => item !== key));
            setDrafts((current) => {
                const next = { ...current };
                delete next[key];
                return next;
            });
            return;
        }
        setDeleted((current) => {
            const next = new Set(current);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const clearDrafts = () => {
        setDrafts({});
        setAdded([]);
        setDeleted(new Set());
    };

    const handleSave = () => {
        setSaveError(null);
        setConflict(false);
        save.mutate(changes, {
            onSuccess: clearDrafts,
            onError: (error) => {
                if (isApiErrorCode(error, 'text_changed')) {
                    setConflict(true);
                    setSaveError(TEXT_CHANGED_MESSAGE);
                    return;
                }
                setSaveError(describeApiError(error, 'The global values could not be saved.'));
            },
        });
    };

    const reloadAfterConflict = () => {
        void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_GLOBAL_TEXTS });
        clearDrafts();
        setSaveError(null);
        setConflict(false);
    };

    const renderVariable = (key: string) => {
        if (!language) return null;
        const entry = byKey.get(key);
        const isDeleted = deleted.has(key);
        const draft = drafts[key]?.[language.id];
        const current = draft ?? savedText(entry, language.id);
        const unsaved = !entry || isDeleted || (draft !== undefined && draft !== savedText(entry, language.id));
        const defaultText = defaultLanguage && defaultLanguage.id !== language.id
            ? (drafts[key]?.[defaultLanguage.id] ?? savedText(entry, defaultLanguage.id))
            : '';
        return (
            <Paper key={key} withBorder radius="md" p="sm" data-testid={`global-value-${key}`} style={isDeleted ? { opacity: 0.6 } : undefined}>
                <Stack gap={6}>
                    <Group justify="space-between" wrap="nowrap">
                        <Group gap="xs">
                            <Code>{`{{globals.${key}}}`}</Code>
                            {isDeleted ? <Badge color="red" variant="light" size="sm">Deleted when saved</Badge> : null}
                            {!isDeleted && unsaved ? <Badge color="yellow" variant="light" size="sm">Not saved</Badge> : null}
                        </Group>
                        {canEdit ? (
                            <Tooltip label={isDeleted ? 'Keep this variable' : 'Delete this variable in every language'} withArrow>
                                <ActionIcon
                                    variant="subtle"
                                    color={isDeleted ? 'gray' : 'red'}
                                    aria-label={isDeleted ? `Keep ${key}` : `Delete ${key}`}
                                    onClick={() => toggleDelete(key)}
                                    disabled={save.isPending}
                                >
                                    {isDeleted ? <IconRestore size={16} /> : <IconTrash size={16} />}
                                </ActionIcon>
                            </Tooltip>
                        ) : null}
                    </Group>
                    {!isDeleted ? (
                        <TextEntryInput
                            field={textField(`globals_${key}`, `Value of ${key}`)}
                            language={language}
                            value={current}
                            onChange={(next) => setDraft(key, language.id, next)}
                            inherited={defaultLanguage && defaultLanguage.id !== language.id ? { language: defaultLanguage, value: defaultText } : null}
                            onReset={current !== '' ? () => setDraft(key, language.id, '') : undefined}
                            disabled={!canEdit || save.isPending}
                        />
                    ) : null}
                </Stack>
            </Paper>
        );
    };

    return (
        <Card shadow="sm" withBorder radius="md" data-testid="config-global-values">
            <Stack gap="md">
                <Group justify="space-between" align="center">
                    <Group gap="sm">
                        <IconVariable size={18} color="var(--mantine-color-blue-6)" />
                        <Title order={4}>Global values</Title>
                        <HistoryActionIcon itemLabel="global values" onOpen={() => setHistoryOpen(true)} />
                    </Group>
                    <Group gap="sm">
                        {language && languages.length > 1 ? (
                            <LocaleTabBadges
                                languages={languages.map((item) => ({ id: item.id, language: item.language, locale: item.locale }))}
                                activeLanguageId={String(language.id)}
                                onActiveLanguageChange={setActiveLanguageId}
                            />
                        ) : null}
                        {canEdit ? (
                            <Button
                                size="xs"
                                leftSection={<IconDeviceFloppy size="1rem" />}
                                onClick={handleSave}
                                disabled={changes.length === 0}
                                loading={save.isPending}
                            >
                                Save values
                            </Button>
                        ) : null}
                    </Group>
                </Group>
                <Text size="sm" c="dimmed">
                    Texts every page, mail and action can use as {'{{globals.<name>}}'}. A language without a text shows the
                    {` ${defaultLanguage?.language ?? 'default language'}`} text.
                    {canEdit ? '' : ' You may read them; changing them needs the right to update texts.'}
                </Text>
                {globals.isError ? <Alert color="red">{describeApiError(globals.error, 'The global values could not be loaded.')}</Alert> : null}
                {saveError ? (
                    <Alert color="red" role="alert">
                        <Group justify="space-between" gap="sm">
                            <Text size="sm">{saveError}</Text>
                            {conflict ? <Button size="xs" variant="light" color="red" onClick={reloadAfterConflict}>Reload values</Button> : null}
                        </Group>
                    </Alert>
                ) : null}
                {globals.isLoading ? <Text size="sm">Loading global values…</Text> : null}
                {!globals.isLoading && keys.length === 0 ? <Text size="sm" c="dimmed">No global values yet.</Text> : null}
                <Stack gap="sm">{keys.map(renderVariable)}</Stack>
                {canEdit ? (
                    <Group align="flex-start" gap="xs">
                        <TextInput
                            size="xs"
                            label="New variable"
                            placeholder="e.g. study_name"
                            value={newName}
                            onChange={(event) => setNewName(event.currentTarget.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') addVariable();
                            }}
                            error={nameError}
                            style={{ flex: 1, maxWidth: 320 }}
                        />
                        <Button size="xs" mt={22} variant="light" leftSection={<IconPlus size={14} />} onClick={addVariable} disabled={trimmedName === '' || nameError !== null}>
                            Add
                        </Button>
                    </Group>
                ) : null}
            </Stack>
            <RevisionHistoryModal
                opened={historyOpen}
                onClose={() => setHistoryOpen(false)}
                kind="global_values"
                itemId={null}
                title="History · global values"
            />
        </Card>
    );
}
