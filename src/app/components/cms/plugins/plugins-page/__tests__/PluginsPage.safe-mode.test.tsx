/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/admin/plugins',
    useSearchParams: () => ({ get: () => null, toString: () => '' }),
}));

vi.mock('next/link', () => ({
    default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({
        permissionChecker: { hasPermission: () => true },
    }),
}));

vi.mock('../../hooks/useAdminPlugins', () => ({
    useAdminPlugins: () => ({
        data: { plugins: [], installMode: 'managed', safeMode: true },
        isLoading: false,
        error: null,
    }),
    useAdminPluginSources: () => ({ data: [] }),
    useAdminPluginOperations: () => ({ data: [] }),
    useAdminPluginEnable: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useAdminPluginDisable: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useAdminPluginUninstall: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useAdminPluginPurge: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useAdminPluginUpdate: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useAdminPluginInstall: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useAdminPluginInspectArchive: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('../../plugin-version-mismatch-banner/PluginVersionMismatchBanner', () => ({
    PluginVersionMismatchBanner: () => null,
}));

vi.mock('../../plugin-operation-progress/PluginOperationProgress', () => ({
    ActivePluginOperationsPanel: () => null,
}));

vi.mock('../../available-plugins-panel/AvailablePluginsPanel', () => ({
    AvailablePluginsPanel: () => null,
}));

vi.mock('../../plugin-sources-panel/PluginSourcesPanel', () => ({
    PluginSourcesPanel: () => null,
}));

import { PluginsPage } from '../PluginsPage';

describe('PluginsPage safe-mode alert (fix-1 F1-P3-A1)', () => {
    it('names selfhelp:safe-mode --disable and not the removed plugin command', async () => {
        renderWithProviders(<PluginsPage />);

        expect(await screen.findByText('Safe mode active')).toBeInTheDocument();
        const alert = screen.getByText(/Disable safe mode/);
        expect(alert.textContent).toContain('selfhelp:safe-mode --disable');
        // Removed CLI name must not appear (split so source search stays clean).
        expect(alert.textContent).not.toContain(['plugin', 'safe-mode'].join(':'));
    });
});
