/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import {
    Alert,
    Button,
    Card,
    Checkbox,
    Group,
    Stack,
    Table,
    TableTbody,
    TableTd,
    TableTh,
    TableThead,
    TableTr,
    Text,
} from '@mantine/core';
import type { ITranslationUnpublishedPage } from '../../../../shared';
import { adminTableClasses as tableStyles } from '../shared/admin-table';

interface ITranslationPagesToPublishProps {
    pages: ITranslationUnpublishedPage[];
    languageNames: Map<number, string>;
    isPublishing: boolean;
    publishErrorByPageId: Record<number, string>;
    onPublish: (pageIds: number[]) => void;
}

/**
 * Pages whose draft translatable text differs from the live copy (C6), with Publish per page and bulk.
 */
export function TranslationPagesToPublish({
    pages,
    languageNames,
    isPublishing,
    publishErrorByPageId,
    onPublish,
}: ITranslationPagesToPublishProps) {
    const [selected, setSelected] = useState<Set<number>>(new Set());

    const publishableIds = useMemo(
        () => pages.filter((p) => p.can_publish && !p.locked_by).map((p) => p.page_id),
        [pages],
    );

    const toggle = (pageId: number, canSelect: boolean) => {
        if (!canSelect) {
            return;
        }
        setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(pageId)) {
                next.delete(pageId);
            } else {
                next.add(pageId);
            }
            return next;
        });
    };

    const selectedPublishable = [...selected].filter((id) => publishableIds.includes(id));

    if (pages.length === 0) {
        return (
            <Card withBorder p="md" data-testid="translation-unpublished-empty">
                <Text size="sm" c="dimmed">
                    No pages need publishing for translations you can read.
                </Text>
            </Card>
        );
    }

    return (
        <Card withBorder p="md" data-testid="translation-unpublished-panel">
            <Stack gap="md">
                <Group justify="space-between" align="center">
                    <div>
                        <Text fw={600}>Pages to publish</Text>
                        <Text size="sm" c="dimmed">
                            Draft translation text differs from the live copy.
                        </Text>
                    </div>
                    <Button
                        size="sm"
                        disabled={selectedPublishable.length === 0 || isPublishing}
                        loading={isPublishing}
                        onClick={() => onPublish(selectedPublishable)}
                        data-testid="translation-publish-selected"
                    >
                        Publish selected ({selectedPublishable.length})
                    </Button>
                </Group>

                <div className={tableStyles.tableWrapper}>
                    <div className={tableStyles.tableScrollContainer}>
                        <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
                            <TableThead>
                                <TableTr>
                                    <TableTh w={40} />
                                    <TableTh>Page</TableTh>
                                    <TableTh>Languages</TableTh>
                                    <TableTh>Changed</TableTh>
                                    <TableTh>Status</TableTh>
                                    <TableTh w={120}>Publish</TableTh>
                                </TableTr>
                            </TableThead>
                            <TableTbody>
                                {pages.map((page) => {
                                    const canSelect = page.can_publish && !page.locked_by;
                                    const lockNote = page.locked_by
                                        ? `Locked by ${page.locked_by.name}`
                                        : null;
                                    const error = publishErrorByPageId[page.page_id];
                                    return (
                                        <TableTr key={page.page_id} data-testid={`unpublished-row-${page.page_id}`}>
                                            <TableTd>
                                                <Checkbox
                                                    aria-label={`Select ${page.keyword}`}
                                                    checked={selected.has(page.page_id)}
                                                    disabled={!canSelect}
                                                    onChange={() => toggle(page.page_id, canSelect)}
                                                />
                                            </TableTd>
                                            <TableTd>
                                                <Text fw={500}>{page.title || page.keyword}</Text>
                                                <Text size="xs" c="dimmed">
                                                    {page.keyword}
                                                </Text>
                                            </TableTd>
                                            <TableTd>
                                                {page.languages
                                                    .map((id) => languageNames.get(id) ?? String(id))
                                                    .join(', ')}
                                            </TableTd>
                                            <TableTd>{page.changed_units}</TableTd>
                                            <TableTd>
                                                {lockNote ? (
                                                    <Text size="sm" c="orange">
                                                        {lockNote}
                                                    </Text>
                                                ) : !page.can_publish ? (
                                                    <Text size="sm" c="dimmed">
                                                        No publish right
                                                    </Text>
                                                ) : (
                                                    <Text size="sm" c="dimmed">
                                                        Ready
                                                    </Text>
                                                )}
                                                {error ? (
                                                    <Alert color="red" mt="xs" p="xs">
                                                        {error}
                                                    </Alert>
                                                ) : null}
                                            </TableTd>
                                            <TableTd>
                                                <Button
                                                    size="xs"
                                                    variant="light"
                                                    disabled={!canSelect || isPublishing}
                                                    onClick={() => onPublish([page.page_id])}
                                                    data-testid={`publish-page-${page.page_id}`}
                                                >
                                                    Publish
                                                </Button>
                                            </TableTd>
                                        </TableTr>
                                    );
                                })}
                            </TableTbody>
                        </Table>
                    </div>
                </div>
            </Stack>
        </Card>
    );
}
