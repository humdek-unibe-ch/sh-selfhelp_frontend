/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import {
    Stack,
    Title,
    Text,
    Button,
    Group,
    Table,
    Badge,
    Anchor,
    Alert,
    Box,
    ActionIcon,
    Tooltip,
    Card,
} from '@mantine/core';
import { IconPlus, IconExternalLink, IconTrash, IconEye } from '@tabler/icons-react';
import Link from 'next/link';
import { useCmsAppsQuery, useRestoreCmsApp } from '../../../../hooks/useCmsApps';
import { useAuth } from '../../../../hooks/useAuth';
import { deletedFilterFor, isMarkedDeleted } from '../../../../utils/deleted.utils';
import { CreateCmsAppModal } from './CreateCmsAppModal';
import { DeleteCmsAppModal } from './DeleteCmsAppModal';
import { EmptyState } from '../../shared/common/EmptyState';
import { adminTableClasses as tableStyles } from '../shared/admin-table';
import { ShowDeletedSwitch, DeletedBadge, DELETED_ROW_STYLE, RestoreActionIcon } from '../shared/deleted-items';
import type { ICmsAppListItem } from '../../../../types/requests/admin/cms-app.types';

export function CmsAppsPage() {
    const { permissionChecker } = useAuth();
    const canRead = permissionChecker?.canReadCmsApps() ?? false;
    const canDelete = permissionChecker?.canDeleteCmsApps() ?? false;
    const [showDeleted, setShowDeleted] = useState(false);
    const deletedFilter = deletedFilterFor(showDeleted);

    const { data: apps = [], isLoading, error } = useCmsAppsQuery(
        { deleted: deletedFilter },
        canRead,
    );
    const restoreMutation = useRestoreCmsApp();
    const [restoringId, setRestoringId] = useState<number | null>(null);

    const [createOpen, setCreateOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<{
        id: number;
        name: string;
        slug: string;
    } | null>(null);

    const restoreApp = (app: ICmsAppListItem) => {
        setRestoringId(app.id);
        restoreMutation.mutate(app.id, { onSettled: () => setRestoringId(null) });
    };

    if (error) {
        return (
            <Alert color="red" title="Failed to load CMS apps">
                {(error as Error).message}
            </Alert>
        );
    }

    return (
        <Stack gap="md">
            <Group justify="space-between" align="flex-start">
                <div>
                    <Title order={1} size="h2">CMS Apps</Title>
                    <Text c="dimmed" size="sm">
                        Structure authoring only. Editors manage records via{' '}
                        <strong>Manage content</strong>.
                    </Text>
                </div>
                {permissionChecker?.canCreateCmsApps() && (
                    <Button leftSection={<IconPlus size="1rem" />} onClick={() => setCreateOpen(true)}>
                        Create app
                    </Button>
                )}
            </Group>

            {canDelete ? (
                <Card withBorder p="md">
                    <ShowDeletedSwitch
                        checked={showDeleted}
                        onChange={setShowDeleted}
                        itemsLabel="CMS apps"
                    />
                </Card>
            ) : null}

            <div className={tableStyles.tableWrapper}>
                <Box className={tableStyles.tableScrollContainer}>
                    <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th className={tableStyles.tableHeader}>Name</Table.Th>
                                <Table.Th className={tableStyles.tableHeader}>Slug</Table.Th>
                                <Table.Th className={tableStyles.tableHeader}>Pages</Table.Th>
                                <Table.Th className={tableStyles.tableHeader}>Manage content</Table.Th>
                                <Table.Th className={tableStyles.tableHeader} w={110}>Actions</Table.Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {apps.map((app) => {
                                const marked = isMarkedDeleted(app);
                                return (
                                <Table.Tr key={app.id} style={marked ? DELETED_ROW_STYLE : undefined}>
                                    <Table.Td className={tableStyles.tableCell}>
                                        <Group gap="xs" wrap="nowrap">
                                            {!marked ? (
                                                <Anchor component={Link} href={`/admin/cms-apps/${app.slug}`} fw={500}>
                                                    {app.name}
                                                </Anchor>
                                            ) : (
                                                <Text fw={500}>{app.name}</Text>
                                            )}
                                            {marked && app.deleted_at ? <DeletedBadge deletedAt={app.deleted_at} /> : null}
                                        </Group>
                                    </Table.Td>
                                    <Table.Td className={tableStyles.tableCell}>
                                        <Badge variant="light">{app.slug}</Badge>
                                    </Table.Td>
                                    <Table.Td className={tableStyles.tableCell}>{app.page_count}</Table.Td>
                                    <Table.Td className={tableStyles.tableCell}>
                                        {!marked && (app.cms_list_keyword || app.id_cms_list_page) ? (
                                            <Anchor
                                                component={Link}
                                                href={`/admin/cms-apps/${encodeURIComponent(app.slug)}/content`}
                                                size="sm"
                                            >
                                                <Group gap={4}>
                                                    <IconExternalLink size="0.85rem" />
                                                    Manage content
                                                </Group>
                                            </Anchor>
                                        ) : (
                                            <Text size="sm" c="dimmed">—</Text>
                                        )}
                                    </Table.Td>
                                    <Table.Td className={tableStyles.tableCell}>
                                        <Group gap={2} wrap="nowrap" justify="flex-end" className={tableStyles.actionsCell}>
                                            {!marked && app.public_list_keyword && (
                                                <Tooltip label="Live preview (public list)">
                                                    <ActionIcon
                                                        component="a"
                                                        href={`/admin/preview/${app.public_list_keyword}`}
                                                        target="_blank"
                                                        variant="subtle"
                                                        color="gray"
                                                        size="sm"
                                                        aria-label={`Live preview ${app.name}`}
                                                    >
                                                        <IconEye size="1rem" />
                                                    </ActionIcon>
                                                </Tooltip>
                                            )}
                                            {marked && canDelete && app.can_delete !== false ? (
                                                <RestoreActionIcon
                                                    itemLabel={app.name}
                                                    loading={restoringId === app.id}
                                                    onRestore={() => restoreApp(app)}
                                                />
                                            ) : null}
                                            {!marked && canDelete && (
                                                <Tooltip label="Delete shell">
                                                    <ActionIcon
                                                        color="red"
                                                        variant="subtle"
                                                        size="sm"
                                                        aria-label={`Delete app ${app.name}`}
                                                        onClick={() =>
                                                            setDeleteTarget({
                                                                id: app.id,
                                                                name: app.name,
                                                                slug: app.slug,
                                                            })
                                                        }
                                                    >
                                                        <IconTrash size="1rem" />
                                                    </ActionIcon>
                                                </Tooltip>
                                            )}
                                        </Group>
                                    </Table.Td>
                                </Table.Tr>
                                );
                            })}
                        </Table.Tbody>
                    </Table>
                </Box>

                {/* Empty / loading state — below the header row. */}
                {isLoading ? (
                    <Text size="sm" c="dimmed" ta="center" py="md">Loading…</Text>
                ) : apps.length === 0 ? (
                    <EmptyState
                        title="No CMS apps yet"
                        description="Create an empty shell, then scaffold or import a template."
                    />
                ) : null}
            </div>

            <CreateCmsAppModal opened={createOpen} onClose={() => setCreateOpen(false)} />
            {deleteTarget && (
                <DeleteCmsAppModal
                    opened
                    onClose={() => setDeleteTarget(null)}
                    appId={deleteTarget.id}
                    appName={deleteTarget.name}
                    appSlug={deleteTarget.slug}
                />
            )}
        </Stack>
    );
}