/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';
import type { IAdminPage } from '../../../../../../types/responses/admin/admin.types';

const hoisted = vi.hoisted(() => ({
    held: new Set<string>(),
    pages: [] as IAdminPage[],
    restoreMutate: vi.fn(),
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({
        permissionChecker: {
            hasPermission: (p: string) => hoisted.held.has(p),
            canReadCmsApps: () => false,
        },
    }),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('../../../../../../hooks/useCmsApps', () => ({
    useCmsAppsQuery: () => ({ data: [] }),
}));

vi.mock('../../../../../../hooks/useAdminPages', () => ({
    useAdminPages: () => ({ pages: hoisted.pages, isLoading: false, error: null }),
}));

vi.mock('../../../../../../hooks/usePageRestore', () => ({
    useRestorePage: () => ({ mutate: hoisted.restoreMutate, isPending: false }),
}));

vi.mock('../PageExportImportModal', () => ({
    PageExportImportModal: () => null,
}));

import { AdminPagesList } from '../AdminPagesList';
import { useAdminStore } from '../../../../../store/admin.store';

const livePage: IAdminPage = {
    id_pages: 1,
    keyword: 'about',
    url: '/about',
    id_parent_page: null,
    is_headless: false,
    is_open_access: true,
    id_page_access_types: 1,
    id_page_types: 2,
    is_system: false,
    is_settings: false,
    crud: 0,
    menu_eligible: true,
};

const deletedPage: IAdminPage = {
    ...livePage,
    id_pages: 2,
    keyword: 'old-about',
    deleted_at: '2026-01-01T00:00:00Z',
    can_delete: true,
};

describe('AdminPagesList deleted pages', () => {
    beforeEach(() => {
        hoisted.held = new Set([PERMISSIONS.ADMIN_PAGE_DELETE]);
        hoisted.pages = [livePage, deletedPage];
        useAdminStore.setState({ showDeletedPages: true });
        hoisted.restoreMutate.mockClear();
    });

    it('shows the Show deleted switch only for holders of admin.page.delete', () => {
        hoisted.held = new Set([PERMISSIONS.ADMIN_PAGE_READ]);
        renderWithProviders(<AdminPagesList />);
        expect(screen.queryByTestId('show-deleted-switch')).not.toBeInTheDocument();

        hoisted.held = new Set([PERMISSIONS.ADMIN_PAGE_DELETE]);
        renderWithProviders(<AdminPagesList />);
        expect(screen.getByTestId('show-deleted-switch')).toBeInTheDocument();
    });

    it('turning on Show deleted sets the flag the page query reads', async () => {
        useAdminStore.setState({ showDeletedPages: false });
        const user = userEvent.setup();
        renderWithProviders(<AdminPagesList />);
        await user.click(screen.getByTestId('show-deleted-switch'));
        expect(useAdminStore.getState().showDeletedPages).toBe(true);
    });

    it('a marked page shows the badge and Restore only', () => {
        renderWithProviders(<AdminPagesList />);
        expect(screen.getByTestId(`page-tree-deleted-${deletedPage.keyword}`)).toBeInTheDocument();
        expect(screen.getByText('Deleted')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Restore page' })).toBeInTheDocument();
    });

    it('Restore calls AdminRestoreApi.page through the restore mutation', async () => {
        const user = userEvent.setup();
        renderWithProviders(<AdminPagesList />);
        await user.click(screen.getByRole('button', { name: 'Restore page' }));
        expect(hoisted.restoreMutate).toHaveBeenCalledWith({
            pageId: deletedPage.id_pages,
            keyword: deletedPage.keyword,
        });
    });
});