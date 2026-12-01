/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert, Button, Stack, Text, Title } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import type { IAdminPage } from '../../../../../types/responses/admin/admin.types';
import { useRestorePage } from '../../../../../hooks/usePageRestore';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';

interface IDeletedPagePanelProps {
    page: IAdminPage;
}

/**
 * Shown when a marked-deleted page is selected: the editor is unavailable (detail is 404).
 */
export function DeletedPagePanel({ page }: IDeletedPagePanelProps) {
    const restoreMutation = useRestorePage();
    const { permissionChecker } = useAuthUser();
    const mayRestore =
        (permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_DELETE) ?? false)
        && page.can_delete !== false;

    return (
        <Stack align="center" py="xl" px="md" gap="md" maw={480} mx="auto">
            <IconAlertCircle size="3rem" color="var(--mantine-color-orange-6)" />
            <Title order={2} size="h3" ta="center">
                This page is deleted
            </Title>
            <Alert color="orange" variant="light" title={`Page "${page.keyword}"`}>
                <Text size="sm">
                    This page is deleted. Restore it to edit it. Its draft, versions and history are still kept on the
                    server.
                </Text>
            </Alert>
            {mayRestore && (
                <Button
                    loading={restoreMutation.isPending}
                    onClick={() =>
                        restoreMutation.mutate({ pageId: page.id_pages, keyword: page.keyword })
                    }
                    data-testid="deleted-page-restore"
                >
                    Restore page
                </Button>
            )}
        </Stack>
    );
}