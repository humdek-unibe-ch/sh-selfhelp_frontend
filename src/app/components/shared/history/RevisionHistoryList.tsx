/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Badge, Group, Stack, Text } from '@mantine/core';
import { describeRevision, type IRevisionHeaderLike } from '../../../../utils/revision-words';
import { formatContentRef } from '../../../../utils/content-ref.utils';

/**
 * What the list draws of one revision header (contract C2). A record's revision, a group's, a
 * role's, an asset's, the access of a page, the memberships of a user and an action's all carry
 * these parts; the optional ones are drawn only when the server sent them.
 */
export interface IRevisionHistoryRow extends IRevisionHeaderLike {
    version: number;
    /** UTC, ISO 8601. */
    created_at: string;
    changed_fields?: number;
    is_checkpoint?: boolean;
    /** A short name of the version (an action version's note, a page version's name). */
    label?: string | null;
    content_ref?: string | null;
    page_ref?: string | null;
    random_seed?: string | null;
    /** A hidden page version keeps its place in the history (it is not removed). */
    hidden_at?: string | null;
    published_at?: string | null;
}

interface IRevisionHistoryListProps<T extends IRevisionHistoryRow> {
    /** Newest first, as the server sends them. */
    items: readonly T[];
    /** The newest version of the item; its row gets the "current" badge. */
    currentVersion: number;
    /** What a row offers on its right: a restore preview, a compare pick. */
    renderActions?: (item: T) => ReactNode;
    /** Draw the content version a record revision was based on (`page:7@v3`, `unknown` for old rows). */
    showContentRef?: boolean;
    /** Drawn when the item has no revision yet. */
    emptyText?: string;
}

function formatWhen(iso: string): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

/**
 * One list of revision headers, the same for every kind of the journal: version, when, who
 * (with "on behalf by" and "impersonated by"), through which door, and what the server noted. The
 * server decides what a caller may see; this only draws it.
 */
export function RevisionHistoryList<T extends IRevisionHistoryRow>({
    items,
    currentVersion,
    renderActions,
    showContentRef = false,
    emptyText = 'No revisions yet.',
}: IRevisionHistoryListProps<T>) {
    if (items.length === 0) {
        return (
            <Text size="sm" c="dimmed" data-testid="revision-history-empty">
                {emptyText}
            </Text>
        );
    }

    return (
        <Stack gap="xs" data-testid="revision-history-list">
            {items.map((item) => {
                const isCurrent = item.version === currentVersion;
                return (
                    <Group
                        key={item.version}
                        justify="space-between"
                        align="flex-start"
                        wrap="wrap"
                        gap="xs"
                        data-testid="revision-row"
                        data-version={item.version}
                    >
                        <Stack gap={2} style={{ minWidth: 0, flex: '1 1 16rem' }}>
                            <Group gap="xs" wrap="wrap">
                                <Text fw={600}>v{item.version}</Text>
                                {isCurrent && <Badge size="xs">current</Badge>}
                                {item.is_checkpoint === true && (
                                    <Badge size="xs" variant="light" color="gray">
                                        checkpoint
                                    </Badge>
                                )}
                                {item.hidden_at && (
                                    <Badge size="xs" variant="light" color="gray">
                                        hidden
                                    </Badge>
                                )}
                                <Text size="sm" data-testid="revision-description">
                                    {describeRevision(item)}
                                </Text>
                            </Group>
                            <Group gap="xs" wrap="wrap">
                                <Text size="xs" c="dimmed">
                                    {formatWhen(item.created_at)}
                                </Text>
                                {typeof item.changed_fields === 'number' && (
                                    <Text size="xs" c="dimmed">
                                        {item.changed_fields} change{item.changed_fields === 1 ? '' : 's'}
                                    </Text>
                                )}
                                {item.label && (
                                    <Text size="xs" c="dimmed" data-testid="revision-label">
                                        {item.label}
                                    </Text>
                                )}
                                {showContentRef && (
                                    <Text size="xs" c="dimmed" data-testid="content-ref-revision">
                                        Content version: {formatContentRef(item.content_ref)}
                                    </Text>
                                )}
                                {item.page_ref && (
                                    <Text size="xs" c="dimmed">
                                        Page version: {item.page_ref}
                                    </Text>
                                )}
                            </Group>
                        </Stack>
                        {renderActions ? <Group gap="xs">{renderActions(item)}</Group> : null}
                    </Group>
                );
            })}
        </Stack>
    );
}
