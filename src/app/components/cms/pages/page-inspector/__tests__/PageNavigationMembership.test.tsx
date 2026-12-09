/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

/**
 * L6: "Add to menu → <menu>" only opened the menu builder; it must add the
 * page to that menu and confirm it.
 */
const { createMenuItem, showNotification, pageState } = vi.hoisted(() => ({
    createMenuItem: vi.fn(),
    showNotification: vi.fn(),
    pageState: { menuEligible: true },
}));

vi.mock('../../../../../../api/admin/navigation.api', () => ({
    AdminNavigationApi: { createMenuItem, deleteMenuItem: vi.fn() },
}));
vi.mock('@mantine/notifications', () => ({ notifications: { show: showNotification } }));
vi.mock('../../../../../../hooks/usePermissionChecks', () => ({ useCanUpdateNavigation: () => true }));
vi.mock('../../../../../../hooks/useAdminPages', () => ({
    useAdminPages: () => ({
        pages: [{
            id_pages: 5,
            keyword: 'about',
            menu_eligible: pageState.menuEligible,
            navigationMembership: [{ menu_key: 'web_header', explicit: true, menu_item_id: 1 }],
        }],
        isLoading: false,
    }),
}));

import { PageNavigationMembership } from '../page-field-groups';

// Under a loaded full run (many files in parallel) opening the Mantine menu (its transition runs on
// timers) can take more than 5 s, so each async test gets 20 s and each wait may use most of it.
// A wait shorter than the test budget gave up while the menu was still opening (verify of task
// 2026-12-08-architecture-cleanup: menu open, item "Web footer" not yet rendered after 5 s).
const ASYNC_TEST_TIMEOUT_MS = 20_000;
const WAIT_MS = 15_000;

describe('PageNavigationMembership "Add to menu"', () => {
    beforeEach(() => {
        pageState.menuEligible = true;
    });

    it('adds the page to the chosen menu and confirms it', async () => {
        createMenuItem.mockResolvedValue({ item: { id: 2 }, children: [] });
        renderWithProviders(<PageNavigationMembership pageId={5} />);

        await userEvent.click(screen.getByRole('button', { name: 'Add to menu' }));
        await userEvent.click(await screen.findByRole('menuitem', { name: 'Web footer' }, { timeout: WAIT_MS }));

        await waitFor(() =>
            expect(createMenuItem).toHaveBeenCalledWith('web_footer', { item_type: 'page', page_id: 5, parent_item_id: null }),
        { timeout: WAIT_MS });
        await waitFor(() => expect(showNotification).toHaveBeenCalledWith(expect.objectContaining({ color: 'green' })), { timeout: WAIT_MS });
    }, ASYNC_TEST_TIMEOUT_MS);

    it('disables menus the page is already in', async () => {
        renderWithProviders(<PageNavigationMembership pageId={5} />);

        await userEvent.click(screen.getByRole('button', { name: 'Add to menu' }));

        expect(await screen.findByRole('menuitem', { name: /Web header/ }, { timeout: WAIT_MS })).toBeDisabled();
    }, ASYNC_TEST_TIMEOUT_MS);

    // The menu builder never offers pages whose type can't be in a public menu.
    it('cannot add a page that is not eligible for menus', () => {
        pageState.menuEligible = false;
        renderWithProviders(<PageNavigationMembership pageId={5} />);

        expect(screen.getByRole('button', { name: 'Add to menu' })).toBeDisabled();
    });
});
