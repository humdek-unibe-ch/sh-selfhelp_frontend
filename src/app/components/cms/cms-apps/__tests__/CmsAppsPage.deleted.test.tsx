/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';

const useCmsAppsQuery = vi.fn();
const restoreMutate = vi.fn();
const hasPermission = vi.fn();

vi.mock('../../../../../hooks/useCmsApps', () => ({
    useCmsAppsQuery: (...args: unknown[]) => useCmsAppsQuery(...args),
    useRestoreCmsApp: () => ({ mutate: restoreMutate, isPending: false }),
}));

vi.mock('../../../../../hooks/useAuth', () => ({
    useAuth: () => ({
        permissionChecker: {
            canReadCmsApps: () => true,
            canCreateCmsApps: () => false,
            canDeleteCmsApps: () => hasPermission(PERMISSIONS.ADMIN_CMS_APP_DELETE),
            hasPermission,
        },
    }),
}));

vi.mock('../CreateCmsAppModal', () => ({ CreateCmsAppModal: () => null }));
vi.mock('../DeleteCmsAppModal', () => ({ DeleteCmsAppModal: () => null }));
vi.mock('next/link', () => ({
    default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

import { CmsAppsPage } from '../CmsAppsPage';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();

describe('CmsAppsPage mark-deleted', () => {
    beforeEach(() => {
        useCmsAppsQuery.mockReset();
        restoreMutate.mockReset();
        hasPermission.mockImplementation((p: string) => p === PERMISSIONS.ADMIN_CMS_APP_DELETE);
        useCmsAppsQuery.mockReturnValue({
            data: [
                {
                    id: 2,
                    name: 'Old app',
                    slug: 'old-app',
                    description: null,
                    page_count: 1,
                    id_form_section: null,
                    id_cms_list_page: null,
                    cms_list_keyword: null,
                    cms_list_url: null,
                    id_cms_detail_page: null,
                    id_public_list_page: null,
                    public_list_keyword: null,
                    public_list_url: null,
                    id_public_detail_page: null,
                    created_at: '2026-01-01T00:00:00Z',
                    updated_at: null,
                    deleted_at: '2026-11-10T10:00:00Z',
                    can_delete: true,
                },
            ],
            isLoading: false,
            error: null,
        });
    });

    it('passes deleted=include when Show deleted is toggled', async () => {
        const user = userEvent.setup();
        renderWithProviders(<CmsAppsPage />);

        await user.click(await screen.findByTestId('show-deleted-filter'));
        await user.click(await screen.findByText('Include deleted'));

        await waitFor(() => {
            expect(useCmsAppsQuery).toHaveBeenCalledWith({ deleted: 'include' }, true);
        });
    });

    it('offers Restore on a marked app row', async () => {
        renderWithProviders(<CmsAppsPage />);
        expect(await screen.findByTestId('restore-button')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /delete app old app/i })).not.toBeInTheDocument();
    });

    it('calls restore mutation when Restore is clicked', async () => {
        const user = userEvent.setup();
        renderWithProviders(<CmsAppsPage />);
        await user.click(await screen.findByTestId('restore-button'));
        expect(restoreMutate).toHaveBeenCalledWith(2, expect.any(Object));
    });
});