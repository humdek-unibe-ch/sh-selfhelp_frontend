/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import {
    ActionIcon,
    Alert,
    Badge,
    Button,
    Group,
    Paper,
    Stack,
    Switch,
    Text,
    TextInput,
} from '@mantine/core';
import {
    IconArrowDown,
    IconArrowUp,
    IconGripVertical,
    IconPlus,
    IconTrash,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { TextEntryInput } from '../text-entry/TextEntryInput';
import {
    type IOptionEditorIssue,
    type IOptionEditorLanguage,
    type IOptionEditorRow,
    type TOptionLabels,
    optionEditorLabels,
    orderOptionEditorRows,
    parseOptionEditorRows,
    serializeOptionEditorRows,
    validateOptionEditorRows,
    validateSerializedOptionConfiguration,
} from './option-catalog-editor.utils';

interface IOptionCatalogEditorProps {
    /** The catalogue JSON: the lasting value of each option, its order, `disabled` and `meta`. */
    catalogValue: string;
    /** The label of each option per language: texts kept beside the catalogue, not inside it. */
    labels: TOptionLabels;
    /** The option values the server has stored. Their codes are read-only: a value names one answer for good. */
    savedValues: readonly string[];
    /** The editing language: the inspector's one language switch drives every text input of the section. */
    language: IOptionEditorLanguage;
    /** The language visitors fall back to when the editing language has no label. */
    defaultLanguage: IOptionEditorLanguage | null;
    /** Every language of the install: a row carries the labels of all of them. */
    languages: IOptionEditorLanguage[];
    onCatalogChange: (value: string) => void;
    onLabelsChange: (labels: TOptionLabels) => void;
    dataVariables?: Record<string, string>;
    disabled?: boolean;
}

function issueFor(
    issues: IOptionEditorIssue[],
    rowIndex: number,
    field: IOptionEditorIssue['field'],
    languageId?: number,
): string | undefined {
    return issues.find((issue) =>
        issue.rowIndex === rowIndex
        && issue.field === field
        && issue.languageId === languageId
    )?.message;
}

function moveRow(rows: IOptionEditorRow[], fromIndex: number, toIndex: number): IOptionEditorRow[] {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= rows.length || toIndex >= rows.length) {
        return rows;
    }
    const next = [...rows];
    const [item] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, item);
    return next;
}

export function OptionCatalogEditor({
    catalogValue,
    labels,
    savedValues,
    language,
    defaultLanguage,
    languages,
    onCatalogChange,
    onLabelsChange,
    dataVariables,
    disabled = false,
}: IOptionCatalogEditorProps): React.ReactElement {
    const parsedRows = useMemo(
        () => parseOptionEditorRows(catalogValue, labels, languages, savedValues),
        [catalogValue, labels, languages, savedValues],
    );
    const [rows, setRows] = useState<IOptionEditorRow[]>(parsedRows);
    const [prevCatalogValue, setPrevCatalogValue] = useState(catalogValue);
    const [prevLabels, setPrevLabels] = useState(labels);
    // What this editor last wrote: its own echo coming back through the props keeps the rows (and their `saved`
    // flags) instead of parsing them again; only a change from outside (a load, a reload after a save) does.
    const [lastCommitted, setLastCommitted] = useState<string | null>(null);
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
    if (prevCatalogValue !== catalogValue || prevLabels !== labels) {
        setPrevCatalogValue(catalogValue);
        setPrevLabels(labels);
        if (JSON.stringify([catalogValue, labels]) !== lastCommitted) {
            setRows(parsedRows);
        }
    }

    const sourceIssues = validateSerializedOptionConfiguration(catalogValue, labels, languages, defaultLanguage)
        .filter((issue) => issue.rowIndex < 0);
    const rowIssues = validateOptionEditorRows(rows, defaultLanguage);
    const issues = [...sourceIssues, ...rowIssues];

    const commit = (nextRows: IOptionEditorRow[]): void => {
        const ordered = orderOptionEditorRows(nextRows);
        const catalog = serializeOptionEditorRows(ordered);
        const nextLabels = optionEditorLabels(ordered);
        setRows(ordered);
        setLastCommitted(JSON.stringify([catalog, nextLabels]));
        onCatalogChange(catalog);
        onLabelsChange(nextLabels);
    };

    const updateRow = (rowIndex: number, update: Partial<IOptionEditorRow>): void => {
        commit(rows.map((row, index) => index === rowIndex ? { ...row, ...update } : row));
    };

    const updateLabel = (rowIndex: number, label: string): void => {
        const row = rows[rowIndex];
        if (!row) {
            return;
        }
        updateRow(rowIndex, {
            labels: {
                ...row.labels,
                [language.id]: label,
            },
        });
    };

    const addRow = (): void => {
        commit([
            ...rows,
            {
                value: '',
                sort: String(rows.length + 1),
                disabled: false,
                labels: Object.fromEntries(languages.map((entry) => [entry.id, ''])),
            },
        ]);
    };

    const handleMove = (fromIndex: number, toIndex: number): void => {
        commit(moveRow(rows, fromIndex, toIndex));
    };

    return (
        <Stack gap="sm">
            {issues.length > 0 ? (
                <Alert color="red" title="Fix option errors" role="alert" p="xs">
                    <Stack gap={2}>
                        {issues.slice(0, 4).map((issue, index) => (
                            <Text size="xs" key={`${issue.rowIndex}-${issue.field}-${issue.languageId ?? 0}-${index}`}>
                                {issue.message}
                            </Text>
                        ))}
                        {issues.length > 4 ? (
                            <Text size="xs" c="dimmed">{issues.length - 4} more…</Text>
                        ) : null}
                    </Stack>
                </Alert>
            ) : null}

            {rows.length === 0 ? (
                <Text size="sm" c="dimmed">No options yet. Add the first choice below.</Text>
            ) : (
                <Stack gap="xs">
                    {rows.map((row, rowIndex) => (
                        <Paper
                            key={rowIndex}
                            withBorder
                            p="sm"
                            radius="md"
                            draggable={!disabled}
                            onDragStart={() => setDraggedIndex(rowIndex)}
                            onDragOver={(event) => {
                                event.preventDefault();
                            }}
                            onDrop={(event) => {
                                event.preventDefault();
                                if (draggedIndex !== null && draggedIndex !== rowIndex) {
                                    handleMove(draggedIndex, rowIndex);
                                }
                                setDraggedIndex(null);
                            }}
                            onDragEnd={() => setDraggedIndex(null)}
                            style={{
                                opacity: draggedIndex === rowIndex ? 0.65 : 1,
                                cursor: disabled ? 'default' : 'grab',
                            }}
                        >
                            <Group justify="space-between" mb="xs" wrap="nowrap">
                                <Group gap={4} wrap="nowrap">
                                    <ActionIcon
                                        variant="subtle"
                                        color="gray"
                                        size="sm"
                                        aria-label={`Drag option ${rowIndex + 1}`}
                                        style={{ cursor: disabled ? 'default' : 'grab' }}
                                        disabled={disabled}
                                    >
                                        <IconGripVertical size={15} />
                                    </ActionIcon>
                                    <ActionIcon
                                        variant="subtle"
                                        size="sm"
                                        aria-label={`Move option ${rowIndex + 1} up`}
                                        disabled={disabled || rowIndex === 0}
                                        onClick={() => handleMove(rowIndex, rowIndex - 1)}
                                    >
                                        <IconArrowUp size={15} />
                                    </ActionIcon>
                                    <ActionIcon
                                        variant="subtle"
                                        size="sm"
                                        aria-label={`Move option ${rowIndex + 1} down`}
                                        disabled={disabled || rowIndex === rows.length - 1}
                                        onClick={() => handleMove(rowIndex, rowIndex + 1)}
                                    >
                                        <IconArrowDown size={15} />
                                    </ActionIcon>
                                    <Text size="sm" fw={600}>Option {rowIndex + 1}</Text>
                                    {row.disabled ? <Badge size="xs" color="gray">Disabled</Badge> : null}
                                </Group>
                                <Group gap="xs" wrap="nowrap">
                                    <Switch
                                        size="xs"
                                        label="Disabled"
                                        checked={row.disabled}
                                        onChange={(event) => updateRow(rowIndex, { disabled: event.currentTarget.checked })}
                                        disabled={disabled}
                                        aria-label={`Disable option ${rowIndex + 1}`}
                                    />
                                    <ActionIcon
                                        color="red"
                                        variant="subtle"
                                        size="sm"
                                        onClick={() => commit(rows.filter((_, index) => index !== rowIndex))}
                                        disabled={disabled}
                                        aria-label={`Remove option ${rowIndex + 1}`}
                                    >
                                        <IconTrash size={15} />
                                    </ActionIcon>
                                </Group>
                            </Group>

                            <TextInput
                                label="Code"
                                description={row.saved
                                    ? 'Saved: this code names the answer for good. Remove the option to retire it.'
                                    : 'Stored value (language-neutral). It cannot change once saved.'}
                                value={row.value}
                                onChange={(event) => updateRow(rowIndex, { value: event.currentTarget.value })}
                                error={issueFor(rowIssues, rowIndex, 'value')}
                                readOnly={row.saved === true}
                                disabled={disabled}
                                aria-label={`Option ${rowIndex + 1} code`}
                                placeholder="e.g. release"
                                size="sm"
                                mb="xs"
                            />

                            <TextEntryInput
                                field={{
                                    id: rowIndex,
                                    name: `option_${rowIndex}_label`,
                                    title: `Option ${rowIndex + 1} label`,
                                    type: 'text',
                                    default_value: null,
                                    help: null,
                                    translations: [],
                                }}
                                language={language}
                                value={row.labels[language.id] ?? ''}
                                onChange={(next) => updateLabel(rowIndex, next)}
                                inherited={defaultLanguage !== null && defaultLanguage.id !== language.id
                                    ? { language: defaultLanguage, value: row.labels[defaultLanguage.id] ?? '' }
                                    : null}
                                onReset={() => updateLabel(rowIndex, '')}
                                dataVariables={dataVariables}
                                disabled={disabled}
                            />
                        </Paper>
                    ))}
                </Stack>
            )}

            <Button
                variant="light"
                size="sm"
                leftSection={<IconPlus size={16} />}
                onClick={addRow}
                disabled={disabled}
                style={{ alignSelf: 'flex-start' }}
            >
                Add option
            </Button>
        </Stack>
    );
}