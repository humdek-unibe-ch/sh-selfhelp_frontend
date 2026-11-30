/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Button } from '@mantine/core';
import { IconHistory } from '@tabler/icons-react';
import { RevisionHistoryModal } from '../../../shared/history';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';

interface IPageAccessHistoryButtonProps {
    pageId: number;
    keyword: string;
}

/** Opens the shared journal for who may reach this page (`page_access`). */
export function PageAccessHistoryButton({ pageId, keyword }: IPageAccessHistoryButtonProps) {
    const [opened, setOpened] = useState(false);
    const { permissionChecker } = useAuthUser();
    const mayRead = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_READ) ?? false;

    if (!mayRead) {
        return null;
    }

    return (
        <>
            <Button
                variant="light"
                size="xs"
                leftSection={<IconHistory size="0.95rem" />}
                onClick={() => setOpened(true)}
                data-testid="page-access-history-open"
                aria-label="Access history"
            >
                Access history
            </Button>
            <RevisionHistoryModal
                opened={opened}
                onClose={() => setOpened(false)}
                kind="page_access"
                itemId={pageId}
                title={`Access history · page ${keyword}`}
                size="lg"
            />
        </>
    );
}