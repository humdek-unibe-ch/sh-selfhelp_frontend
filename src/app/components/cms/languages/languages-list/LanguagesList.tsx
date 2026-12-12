/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import {
    Table,
    Card,
    Group,
    ActionIcon,
    Tooltip,
    LoadingOverlay,
    Text,
    Stack,
    Center,
    Box,
} from '@mantine/core';

import {
    IconEdit,
    IconTrash,
} from '@tabler/icons-react';
import { useRestoreLanguage } from '../../../../../hooks/useLanguages';
import { type ILanguage } from '../../../../../types/responses/admin/languages.types';
import { EmptyState } from '../../../shared/common/EmptyState';
import { adminTableClasses as tableStyles } from '../../shared/admin-table';
import {
    DeletedBadge,
    DELETED_ROW_STYLE,
    RestoreActionIcon,
} from '../../shared/deleted-items';
import { isMarkedDeleted } from '../../../../../utils/deleted.utils';
import classes from './LanguagesList.module.css';

const REASON_DEFAULT_NO_DELETE = 'The default language cannot be deleted';

interface ILanguagesListProps {
    languages: ILanguage[];
    isLoading?: boolean;
    error?: unknown;
    onCreateLanguage?: () => void;
    onEditLanguage?: (languageId: number) => void;
    onDeleteLanguage?: (languageId: number, languageName: string, languageLocale: string) => void;
    /** When true, Restore is drawn on marked rows (caller holds admin.language.update). */
    mayRestore?: boolean;
}

export function LanguagesList({
    languages,
    isLoading = false,
    error = null,
    onEditLanguage,
    onDeleteLanguage,
    mayRestore = false,
}: ILanguagesListProps) {
    const restoreLanguage = useRestoreLanguage();

    // Loading state
    if (isLoading) {
        return (
            <Card withBorder shadow="sm" radius="md">
                <LoadingOverlay visible={true} />
                <Center h={200}>
                    <Text>Loading languages...</Text>
                </Center>
            </Card>
        );
    }

    // Error state
    if (error) {
        const message = error instanceof Error ? error.message : 'Failed to load languages';
        return (
            <Card withBorder shadow="sm" radius="md">
                <Center h={200}>
                    <Stack align="center" gap="xs">
                        <Text c="red" fw={500}>Error loading languages</Text>
                        <Text size="sm" c="dimmed">{message}</Text>
                    </Stack>
                </Center>
            </Card>
        );
    }

    const hasLanguages = languages && languages.length > 0;
    // Edit, delete and restore are drawn only when the page passes them (it does for admin.language.update).
    const hasActions = onEditLanguage !== undefined || onDeleteLanguage !== undefined || mayRestore;

    return (
        <div className={tableStyles.tableWrapper}>
            <Box className={tableStyles.tableScrollContainer}>
                    <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th className={tableStyles.tableHeader}>ID</Table.Th>
                                <Table.Th className={tableStyles.tableHeader}>Language</Table.Th>
                                <Table.Th className={tableStyles.tableHeader}>CSV Separator</Table.Th>
                                {hasActions && <Table.Th className={tableStyles.tableHeader} w={120}>Actions</Table.Th>}
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {hasLanguages && languages.map((language: ILanguage) => {
                                const markedDeleted = isMarkedDeleted(language);
                                return (
                                <Table.Tr key={language.id} style={markedDeleted ? DELETED_ROW_STYLE : undefined}>
                                    <Table.Td className={tableStyles.tableCell}>
                                        <Text size="sm" fw={500}>{language.id}</Text>
                                    </Table.Td>
                                    <Table.Td className={tableStyles.tableCell}>
                                        <Group gap="xs" align="center" wrap="nowrap">
                                            <span className={classes.langText}>
                                                <Text span size="sm" className={classes.langName}>{language.language}</Text>
                                                <Text span size="xs" c="dimmed" className={classes.langLocale}>{language.locale}</Text>
                                            </span>
                                            {markedDeleted && <DeletedBadge deletedAt={language.deleted_at} />}
                                        </Group>
                                    </Table.Td>
                                    <Table.Td className={tableStyles.tableCell}>
                                        <Text size="sm" fw={500}>{language.csvSeparator}</Text>
                                    </Table.Td>
                                    {hasActions && <Table.Td className={tableStyles.tableCell}>
                                        {markedDeleted ? (
                                            <Group gap={2} wrap="nowrap" className={tableStyles.actionsCell}>
                                                {mayRestore && (
                                                    <RestoreActionIcon
                                                        itemLabel="language"
                                                        loading={restoreLanguage.isPending}
                                                        onRestore={() => restoreLanguage.mutate(language.id)}
                                                    />
                                                )}
                                            </Group>
                                        ) : (
                                        <Group gap={2} wrap="nowrap" className={tableStyles.actionsCell}>
                                            {onEditLanguage && <Tooltip label="Edit language" withArrow>
                                                <ActionIcon
                                                    size="sm"
                                                    variant="subtle"
                                                    color="gray"
                                                    aria-label={`Edit ${language.language}`}
                                                    onClick={() => onEditLanguage(language.id)}
                                                >
                                                    <IconEdit size={16} />
                                                </ActionIcon>
                                            </Tooltip>}
                                            {/* Default language: no delete control (P5-A2); tooltip is on the language name. */}
                                            {language.isDefault && (
                                                <Tooltip label={REASON_DEFAULT_NO_DELETE} withArrow>
                                                    <Text size="xs" c="dimmed" component="span" data-testid="default-language-no-delete">
                                                        Default
                                                    </Text>
                                                </Tooltip>
                                            )}
                                            {onDeleteLanguage && !language.isDefault && (
                                                <Tooltip label="Delete language" withArrow>
                                                    <ActionIcon
                                                        size="sm"
                                                        variant="subtle"
                                                        color="red"
                                                        aria-label={`Delete ${language.language}`}
                                                        onClick={() => onDeleteLanguage(language.id, language.language, language.locale)}
                                                    >
                                                        <IconTrash size={16} />
                                                    </ActionIcon>
                                                </Tooltip>
                                            )}
                                        </Group>
                                        )}
                                    </Table.Td>}
                                </Table.Tr>
                                );
                            })}
                        </Table.Tbody>
                    </Table>
                </Box>

                {/* Empty state — inside the shell, below the header row (matches Users). */}
                {!hasLanguages && (
                    <EmptyState
                        title="No languages found"
                        description={hasActions ? 'Get started by creating your first language' : 'No languages have been added yet.'}
                    />
                )}
            </div>
    );
}
