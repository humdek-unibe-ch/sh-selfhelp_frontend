/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../../test-utils/renderWithProviders';
import { NavigationSearch } from '../NavigationSearch';
import { ADMIN_SCREENS } from '../../../../../../../config/admin-screens';

const push = vi.fn();
const denied = vi.hoisted(() => new Set<string>());

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push }),
    usePathname: () => '/admin',
}));

// The search index is permission-gated; grant the reads this spec relies on so
// "Assets" is a stable, predictable row to assert against.
vi.mock('../../../../../../../hooks/useAuth', () => ({
    useAuth: () => ({
        hasPermission: (permission: string) => !denied.has(permission),
        permissionChecker: {
            canManageUsers: () => false,
            canReadUsers: () => false,
            canReadGroups: () => false,
            canReadRoles: () => false,
            canManageAssets: () => true,
            canReadAssets: () => true,
            canViewUnusedSections: () => false,
            canManageActions: () => false,
            canManageScheduledJobs: () => false,
            canReadActions: () => false,
            canReadScheduledJobs: () => false,
            canReadLanguages: () => false,
            canAccessDataBrowser: () => false,
            canViewAuditLogs: () => false,
            canReadCache: () => false,
            canManagePlugins: () => false,
        },
    }),
}));

vi.mock('../../../../../frontend/plugin-runtime', () => ({
    usePluginMenuItems: () => [],
}));

function renderSearch(adminPagesData: Parameters<typeof NavigationSearch>[0]['adminPagesData'] = {}) {
    return renderWithProviders(
        <div>
            <button type="button">outside</button>
            <NavigationSearch adminPagesData={adminPagesData} onItemSelect={() => {}} />
        </div>,
    );
}

const getInput = () => screen.getByPlaceholderText('Search functions & pages');

describe('NavigationSearch results panel', () => {
    beforeEach(() => {
        push.mockClear();
        denied.clear();
    });

    it('offers Jobs Calendar to a caller with admin.scheduled_job.read', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'calendar');

        expect(screen.getByRole('link', { name: /Calendar/ })).toHaveAttribute(
            'href',
            '/admin/scheduled-jobs/calendar',
        );
    });

    it('does not offer Jobs Calendar without admin.scheduled_job.read', async () => {
        denied.add('admin.scheduled_job.read');
        renderSearch();

        await userEvent.type(getInput(), 'calendar');

        expect(screen.queryByRole('link', { name: /Calendar/ })).toBeNull();
    });

    it('opens the results panel once a query is typed', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');

        expect(screen.getByRole('navigation', { name: 'Search results' })).toBeInTheDocument();
        // Results are real links, and the count is announced.
        expect(screen.getByRole('link', { name: /Assets/ })).toHaveAttribute('href', '/admin/assets');
        expect(screen.getByRole('status')).toHaveTextContent(/\d+ results?/);
    });

    // The docked look depends on this attribute reaching the <input>, where the
    // CSS module flattens its bottom corners against the panel.
    it('marks the input as docked only while the panel is showing', async () => {
        renderSearch();

        expect(getInput()).not.toHaveAttribute('data-panel-open');

        await userEvent.type(getInput(), 'a');
        expect(getInput()).toHaveAttribute('data-panel-open');

        await userEvent.keyboard('{Escape}');
        expect(getInput()).not.toHaveAttribute('data-panel-open');
    });

    it('closes the panel when clicking outside, keeping the typed query', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        expect(screen.getByRole('navigation', { name: 'Search results' })).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'outside' }));

        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();
        expect(getInput()).toHaveValue('a');
    });

    it('closes the panel on Escape without clearing the query', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        await userEvent.keyboard('{Escape}');

        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();
        expect(getInput()).toHaveValue('a');
    });

    it('reopens the panel when the input is clicked again after dismissal', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        await userEvent.keyboard('{Escape}');
        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();

        await userEvent.click(getInput());

        expect(screen.getByRole('navigation', { name: 'Search results' })).toBeInTheDocument();
    });

    it('closes the panel and clears the query after selecting a result', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        await userEvent.click(screen.getByRole('link', { name: /Assets/ }));

        expect(push).toHaveBeenCalledWith('/admin/assets');
        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();
        expect(getInput()).toHaveValue('');
    });

    // Workspace rule 12.3: every menu screen is searchable. A screen added to
    // the registry is found by its label without touching this test.
    it.each(ADMIN_SCREENS.filter((s) => s.in_menu).map((s) => [s.label, s.path] as const))(
        'finds the menu screen "%s" by its label',
        async (label, path) => {
            renderSearch();

            await userEvent.type(getInput(), label.toLowerCase());

            const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
            expect(hrefs).toContain(path);
        },
    );

    it('finds Translations when typing "tra"', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'tra');

        expect(screen.getByRole('link', { name: /Translations/ })).toHaveAttribute('href', '/admin/translations');
    });

    // Configuration pages are not menu screens: they arrive via
    // configurationPageLinks (useAdminPages). A new settings page such as
    // sh-mobile-config is searchable the same way as sh-mail-config (rule 12.3).
    it('finds sh-mobile-config from configurationPageLinks like sh-mail-config', async () => {
        renderSearch({
            configurationPageLinks: [
                { keyword: 'sh-mail-config', label: 'sh-mail-config' },
                { keyword: 'sh-mobile-config', label: 'sh-mobile-config' },
            ],
        });

        await userEvent.type(getInput(), 'sh-mobile-config');

        expect(screen.getByRole('link', { name: /sh-mobile-config/ })).toHaveAttribute(
            'href',
            '/admin/pages/sh-mobile-config',
        );

        await userEvent.clear(getInput());
        await userEvent.type(getInput(), 'sh-mail-config');

        expect(screen.getByRole('link', { name: /sh-mail-config/ })).toHaveAttribute(
            'href',
            '/admin/pages/sh-mail-config',
        );
    });

    it('closes the panel when the clear button is pressed', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();
        expect(getInput()).toHaveValue('');
    });
});
