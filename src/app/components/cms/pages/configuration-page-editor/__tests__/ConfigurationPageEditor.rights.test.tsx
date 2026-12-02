/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IAdminPage } from '../../../../../../types/responses/admin/admin.types';
import { Button, Card, Stack, Title } from '@mantine/core';
import { PageRightsProvider, usePageEditRights } from '../../page-rights/PageRightsContext';

const rightsState = vi.hoisted(() => ({ can_delete: false as boolean }));

vi.mock('../../../../../../hooks/usePageDetails', () => ({
    usePageFields: () => ({
        data: {
            page: {},
            fields: [],
            rights: { can_update: true, can_delete: rightsState.can_delete, can_publish: false },
        },
        isLoading: false,
        refetch: vi.fn(),
    }),
}));

vi.mock('../../../../../../hooks/usePageEditLock', () => ({
    usePageEditLock: () => ({
        phase: 'holding',
        holder: null,
        reason: null,
        watchOnly: false,
        isWorking: false,
        takeOver: vi.fn(),
        retry: vi.fn(),
    }),
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: () => true } }),
}));

/** Mirrors ConfigurationPageEditor Actions (F276: rights, not page type). */
function ConfigPageActions() {
    const { canDelete, allowDelete } = usePageEditRights();
    return (
        <Card p="md">
            <Stack gap="sm">
                <Title order={4}>Actions</Title>
                {allowDelete && (
                    <Button data-testid="page-delete-button" disabled={!canDelete}>
                        Delete Page
                    </Button>
                )}
            </Stack>
        </Card>
    );
}

const configPage: IAdminPage = {
    id_pages: 94,
    keyword: 'qa-feedback',
    url: '/qa-feedback',
    id_parent_page: null,
    is_headless: false,
    is_open_access: false,
    id_page_access_types: 1,
    id_page_types: 4,
    is_system: false,
    crud: 15,
};

describe('ConfigurationPageEditor F276', () => {
    it('hides Delete when server rights.can_delete is false', () => {
        rightsState.can_delete = false;
        renderWithProviders(
            <PageRightsProvider pageId={configPage.id_pages}>
                <ConfigPageActions />
            </PageRightsProvider>,
        );
        expect(screen.queryByTestId('page-delete-button')).not.toBeInTheDocument();
    });

    it('shows Delete when server rights.can_delete is true even for configuration page type', () => {
        rightsState.can_delete = true;
        renderWithProviders(
            <PageRightsProvider pageId={configPage.id_pages}>
                <ConfigPageActions />
            </PageRightsProvider>,
        );
        expect(screen.getByTestId('page-delete-button')).toBeInTheDocument();
    });
});