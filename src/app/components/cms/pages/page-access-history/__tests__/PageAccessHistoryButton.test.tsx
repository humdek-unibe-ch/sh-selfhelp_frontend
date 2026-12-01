/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';

const hoisted = vi.hoisted(() => ({
    listHistory: vi.fn(
        async (_kind: string, _id: number, _page: number, _pageSize: number) =>
            ({ items: [], page: 1, page_size: 20, total: 0 }),
    ),
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({
        permissionChecker: { hasPermission: (p: string) => p === PERMISSIONS.ADMIN_PAGE_READ },
    }),
}));

vi.mock('../../../../../../api/admin/revision-history.api', () => ({
    AdminRevisionHistoryApi: { list: hoisted.listHistory },
}));

import { PageAccessHistoryButton } from '../PageAccessHistoryButton';

describe('PageAccessHistoryButton', () => {
    it('opens the shared history dialog and loads page_access history', async () => {
        const user = userEvent.setup();
        renderWithProviders(<PageAccessHistoryButton pageId={42} keyword="about" />);
        await user.click(screen.getByTestId('page-access-history-open'));
        expect(await screen.findByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText('Access history · page about')).toBeInTheDocument();
        await vi.waitFor(() =>
            expect(hoisted.listHistory).toHaveBeenCalledWith('page_access', 42, 1, 20),
        );
    });
});