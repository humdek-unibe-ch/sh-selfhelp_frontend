/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo } from 'react';
import {
    Alert,
    Badge,
    Box,
    Button,
    Group,
    Stack,
    Text,
    Title,
} from '@mantine/core';
import { IconArrowLeft, IconExternalLink } from '@tabler/icons-react';
import Link from 'next/link';
import type {
    ITranslationEntry,
    ITranslationSaveResult,
    TTranslationRefusalReason,
} from '../../../../shared';
import { useInterpolationVariables } from '../../../../hooks/useInterpolationVariables';
import { sanitizeHtmlForBlock } from '../../../../utils/html-sanitizer.utils';
import {
    fieldLabelFromContext,
    liveMarkupCheck,
    markupCheckMessages,
} from '../../../../utils/translation-markup';
import { GLOBAL_VALUES_KEYWORD } from '../pages/configuration-page-editor/configurationFieldGroups';
import { TranslationUnitEditor } from './TranslationUnitEditor';
import { translationRefusalSentence } from './translation-refusal';
import classes from './TranslationWorkArea.module.css';

function editorHref(entry: ITranslationEntry): string | null {
    switch (entry.kind) {
        case 'page':
            return `/admin/pages/${entry.item_id}`;
        case 'section':
            // A section text opens the page it is listed under (the lowest page the caller may read).
            return entry.page_id === null ? null : `/admin/pages/${entry.page_id}`;
        case 'action':
            return `/admin/actions/${entry.item_id}`;
        case 'navigation_item':
        case 'navigation_settings':
            return '/admin/navigation';
        case 'asset':
            return '/admin/assets';
        case 'record':
            return '/admin/data';
        case 'system':
            return '/admin/system-texts';
        case 'global':
            return `/admin/pages/${GLOBAL_VALUES_KEYWORD}`;
        default:
            return null;
    }
}

function canEdit(entry: ITranslationEntry): boolean {
    return entry.can_update && entry.locked_by === null;
}

function editDisabledReason(entry: ITranslationEntry): string | null {
    if (entry.locked_by) {
        return `Locked by ${entry.locked_by.name}`;
    }
    if (!entry.can_update) {
        return 'You cannot update this unit';
    }
    return null;
}

interface ITranslationEditorPanelProps {
    entry: ITranslationEntry | null;
    value: string;
    onChange: (value: string) => void;
    result: ITranslationSaveResult | undefined;
    positionLabel: string;
    isSaving: boolean;
    dirty: boolean;
    canLoadVariables: boolean;
    onSaveAndNext: () => void;
    onSkip: () => void;
    onReload: () => void;
    onBack?: () => void;
    showBack?: boolean;
}

/**
 * Right editor panel: rendered source, item editor for target, checks, Save and next.
 */
export function TranslationEditorPanel({
    entry,
    value,
    onChange,
    result,
    positionLabel,
    isSaving,
    dirty,
    canLoadVariables,
    onSaveAndNext,
    onSkip,
    onReload,
    onBack,
    showBack = false,
}: ITranslationEditorPanelProps) {
    const variablesEnabled =
        !!entry?.variables && canLoadVariables && canEdit(entry);

    const variablesQuery = useInterpolationVariables(
        entry?.variables?.context ?? 'global',
        entry?.variables?.id ?? null,
        variablesEnabled,
    );

    const dataVariables = variablesQuery.data;

    const check = useMemo(() => {
        if (!entry) {
            return null;
        }
        return liveMarkupCheck(entry.source, value, entry.format);
    }, [entry, value]);

    const checkMessages = check ? markupCheckMessages(check) : null;

    if (!entry) {
        return (
            <Box className={classes.panelEmpty} data-testid="translation-editor-panel">
                <Text c="dimmed">Select a text in the list to translate.</Text>
            </Box>
        );
    }

    const disabledReason = editDisabledReason(entry);
    const editable = canEdit(entry);
    const conflict =
        result?.status === 'refused' &&
        (result.reason === 'source_changed' || result.reason === 'target_changed');
    const href = editorHref(entry);
    const title = `${entry.item_label} › ${fieldLabelFromContext(entry.context)}`;
    const sourceHtml = entry.source ?? '';
    const showHtmlSource = entry.format === 'html';

    return (
        <Stack gap="sm" className={classes.panel} data-testid="translation-editor-panel">
            {showBack && onBack ? (
                <Button
                    variant="subtle"
                    size="compact-sm"
                    leftSection={<IconArrowLeft size={14} />}
                    onClick={onBack}
                    data-testid="translation-panel-back"
                    w="fit-content"
                >
                    Back to list
                </Button>
            ) : null}

            <Group justify="space-between" align="flex-start" wrap="wrap" gap="xs">
                <Box style={{ flex: 1, minWidth: 0 }}>
                    <Title order={4} lineClamp={2} data-testid="translation-panel-title">
                        {title}
                    </Title>
                    <Group gap={6} mt={4}>
                        <Badge size="sm" variant="light">
                            {entry.kind}
                        </Badge>
                        <Badge size="sm" variant="outline">
                            {entry.field_type}
                        </Badge>
                        {entry.missing ? (
                            <Badge size="sm" color="orange" variant="outline">
                                missing
                            </Badge>
                        ) : null}
                    </Group>
                </Box>
                {href ? (
                    <Button
                        component={Link}
                        href={href}
                        variant="light"
                        size="compact-sm"
                        rightSection={<IconExternalLink size={14} />}
                        data-testid="open-in-editor"
                    >
                        Open in editor
                    </Button>
                ) : null}
            </Group>

            <Box>
                <Text size="sm" fw={500} mb={4}>
                    Source
                </Text>
                <Box
                    className={classes.sourceSurface}
                    data-testid={`entry-source-rendered-${entry.unit_id}`}
                >
                    {showHtmlSource ? (
                        <div
                            className={classes.sourceHtml}
                            // Sanitized block HTML; variables stay as plain {{token}} text.
                            dangerouslySetInnerHTML={{
                                __html: sanitizeHtmlForBlock(sourceHtml || '—'),
                            }}
                        />
                    ) : (
                        <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                            {sourceHtml || '—'}
                        </Text>
                    )}
                </Box>
            </Box>

            {disabledReason ? (
                <Alert color="gray" variant="light" p="xs">
                    {disabledReason}
                </Alert>
            ) : null}

            {editable ? (
                <TranslationUnitEditor
                    entry={entry}
                    value={value}
                    onChange={onChange}
                    disabled={isSaving}
                    dataVariables={dataVariables}
                />
            ) : (
                <Box>
                    <Text size="sm" fw={500} mb={4}>
                        Target
                    </Text>
                    <Box className={classes.sourceSurface}>
                        <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                            {value || '—'}
                        </Text>
                    </Box>
                </Box>
            )}

            {checkMessages ? (
                <Group gap="md" data-testid="translation-checks" wrap="wrap">
                    <Text
                        size="sm"
                        c={check?.formattingOk ? 'teal' : 'orange'}
                        data-testid="check-formatting"
                    >
                        {checkMessages.formatting}
                    </Text>
                    <Text
                        size="sm"
                        c={
                            check &&
                            check.missingVariables.length === 0 &&
                            check.extraVariables.length === 0
                                ? 'teal'
                                : 'orange'
                        }
                        data-testid="check-variables"
                    >
                        {checkMessages.variables}
                    </Text>
                </Group>
            ) : null}

            {result ? (
                <ResultNote
                    result={result}
                    onReload={conflict ? onReload : undefined}
                />
            ) : null}

            <Group justify="space-between" mt="auto" wrap="wrap" gap="sm">
                <Text size="sm" c="dimmed" data-testid="translation-position">
                    {positionLabel}
                </Text>
                <Group gap="sm">
                    <Button
                        variant="default"
                        onClick={onSkip}
                        disabled={isSaving}
                        data-testid="translation-skip"
                    >
                        Skip
                    </Button>
                    <Button
                        onClick={onSaveAndNext}
                        disabled={!editable || !dirty || isSaving}
                        loading={isSaving}
                        data-testid="translation-save-and-next"
                    >
                        Save and next
                    </Button>
                </Group>
            </Group>
        </Stack>
    );
}

function ResultNote({
    result,
    onReload,
}: {
    result: ITranslationSaveResult;
    onReload?: () => void;
}) {
    if (result.status === 'saved') {
        return (
            <Text size="sm" c="green" data-testid={`result-${result.unit_id}`}>
                Saved
            </Text>
        );
    }
    if (result.status === 'unchanged') {
        return (
            <Text size="sm" c="dimmed" data-testid={`result-${result.unit_id}`}>
                Unchanged
            </Text>
        );
    }
    return (
        <Alert color="red" p="xs" data-testid={`result-${result.unit_id}`}>
            <Text size="sm">
                {translationRefusalSentence(result.reason as TTranslationRefusalReason | undefined)}
            </Text>
            {onReload ? (
                <Button size="compact-xs" variant="light" mt="xs" onClick={onReload}>
                    Reload
                </Button>
            ) : null}
        </Alert>
    );
}
