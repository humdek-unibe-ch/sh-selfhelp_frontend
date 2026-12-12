/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MantineThemeOverride } from '@mantine/core';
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

// The menu opens without a transition: with a duration Mantine opens it through animation frames
// and a timer, which a loaded full run delayed past the wait (F599). `hideDetached` is off because
// jsdom measures every element as 0x0, so the position check marks the button as scrolled away and
// hides the dropdown with `display: none`.
const NO_TRANSITIONS: MantineThemeOverride = {
    components: { Menu: { defaultProps: { transitionProps: { duration: 0 }, hideDetached: false } } },
};

describe('PageNavigationMembership "Add to menu"', () => {
    beforeEach(() => {
        pageState.menuEligible = true;
    });

    it('adds the page to the chosen menu and confirms it', async () => {
        createMenuItem.mockResolvedValue({ item: { id: 2 }, children: [] });
        renderWithProviders(<PageNavigationMembership pageId={5} />, { theme: NO_TRANSITIONS });

        await userEvent.click(screen.getByRole('button', { name: 'Add to menu' }));
        await userEvent.click(screen.getByRole('menuitem', { name: 'Web footer' }));

        await waitFor(() =>
            expect(createMenuItem).toHaveBeenCalledWith('web_footer', { item_type: 'page', page_id: 5, parent_item_id: null }));
        await waitFor(() => expect(showNotification).toHaveBeenCalledWith(expect.objectContaining({ color: 'green' })));
    });

    it('disables menus the page is already in', async () => {
        renderWithProviders(<PageNavigationMembership pageId={5} />, { theme: NO_TRANSITIONS });

        await userEvent.click(screen.getByRole('button', { name: 'Add to menu' }));

        expect(screen.getByRole('menuitem', { name: /Web header/ })).toBeDisabled();
    });

    // The menu builder never offers pages whose type can't be in a public menu.
    it('cannot add a page that is not eligible for menus', () => {
        pageState.menuEligible = false;
        renderWithProviders(<PageNavigationMembership pageId={5} />, { theme: NO_TRANSITIONS });

        expect(screen.getByRole('button', { name: 'Add to menu' })).toBeDisabled();
    });
});
