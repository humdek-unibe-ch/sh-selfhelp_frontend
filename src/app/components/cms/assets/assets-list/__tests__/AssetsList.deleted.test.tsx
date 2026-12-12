/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { openFilterCards } from '../../../../../../test-utils/openFilterCards';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';
import type { IAssetFoldersListParams, IAssetsListParams } from '../../../../../../api/admin/asset.api';
import { notifications } from '@mantine/notifications';

const { hasPermission, assetsState, folderCalls, listRequests, restoreAsset, restoreFolder } = vi.hoisted(() => ({
  hasPermission: vi.fn(),
  assetsState: { assets: [] as Record<string, unknown>[] },
  folderCalls: [] as IAssetFoldersListParams[],
  listRequests: [] as IAssetsListParams[],
  restoreAsset: vi.fn(),
  restoreFolder: vi.fn(),
}));

vi.mock('@mantine/notifications', () => ({
  notifications: { show: vi.fn() },
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
  useAuthUser: () => ({ permissionChecker: { hasPermission }, user: null, isLoading: false, error: null }),
}));
vi.mock('../../../../../../hooks/useGroups', () => ({
  useAllGroups: () => ({ data: { groups: [] }, isLoading: false }),
}));
vi.mock('../../../../../../hooks/useAssets', () => ({
  useAssets: (params: IAssetsListParams) => {
    listRequests.push(params);
    return {
      data: {
        assets: assetsState.assets,
        pagination: { page: 1, pageSize: 100, total: assetsState.assets.length, totalPages: 1 },
      },
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    };
  },
  useAssetFolders: (params: IAssetFoldersListParams = {}) => {
    folderCalls.push(params);
    return { data: [] };
  },
  useDeleteAsset: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useBulkAssetGroups: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useBulkDeleteAssets: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useBulkMoveAssets: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSaveAssetFolder: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteAssetFolder: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRestoreAsset: () => ({
    mutate: (id: number) => {
      restoreAsset(id);
    },
    isPending: false,
  }),
  useRestoreAssetFolder: () => ({ mutate: restoreFolder, isPending: false }),
  useCreateAsset: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateAsset: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { describeApiError } from '../../../../../../utils/api-error-texts';
import { AssetsList } from '../AssetsList';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();

const asset = (id: number, name: string, extras: Record<string, unknown> = {}) => ({
  id,
  uuid: `${String(id).repeat(8)}-1111-4111-8111-111111111111`,
  name,
  url: `/cms-api/v1/assets/${String(id).repeat(8)}-1111-4111-8111-111111111111`,
  mime_type: 'image/png',
  size: 10,
  translations: [],
  folder_id: null,
  roles: [],
  groups: [],
  can_view: true,
  can_update: true,
  can_delete: true,
  created_at: '2026-11-03T10:00:00+00:00',
  updated_at: '2026-11-03T10:00:00+00:00',
  ...extras,
});

const allAssetPerms = (p: string) =>
  p === PERMISSIONS.ADMIN_ASSET_DELETE ||
  p === PERMISSIONS.ADMIN_ASSET_UPDATE ||
  p === PERMISSIONS.ADMIN_ASSET_READ;

describe('AssetsList mark-deleted (C3)', () => {
    beforeEach(() => openFilterCards('assets'));

  beforeEach(() => {
    hasPermission.mockReset();
    assetsState.assets = [];
    listRequests.length = 0;
    folderCalls.length = 0;
    restoreAsset.mockReset();
    restoreFolder.mockReset();
    vi.mocked(notifications.show).mockReset();
  });

  it('shows the Show deleted switch only for delete-right holders', async () => {
    hasPermission.mockImplementation((p) => p === PERMISSIONS.ADMIN_ASSET_UPDATE);
    const { unmount } = renderWithProviders(<AssetsList />);
    expect(screen.queryByTestId('show-deleted-filter')).not.toBeInTheDocument();
    unmount();

    hasPermission.mockImplementation(allAssetPerms);
    renderWithProviders(<AssetsList />);
    expect(await screen.findByTestId('show-deleted-filter')).toBeInTheDocument();
  });

  it('sends deleted=include for assets and folders when Show deleted is on', async () => {
    hasPermission.mockImplementation(allAssetPerms);
    const user = userEvent.setup();
    renderWithProviders(<AssetsList />);

    await user.click(await screen.findByTestId('show-deleted-filter'));
    await user.click(await screen.findByText('Include deleted'));
    // Show deleted is part of the filter draft (S21): the list changes on Apply Filters.
    await user.click(screen.getByRole('button', { name: 'Apply Filters' }));

    await waitFor(() => {
      expect(listRequests.some((r) => r.deleted === 'include')).toBe(true);
      expect(folderCalls.some((c) => c.deleted === 'include')).toBe(true);
    });
  });

  it('shows Deleted badge and Restore without edit/delete on a marked asset', async () => {
    hasPermission.mockImplementation(allAssetPerms);
    assetsState.assets = [
      asset(1, 'logo.png', { deleted_at: '2026-11-02T12:00:00Z', can_update: false, can_delete: true }),
    ];
    const user = userEvent.setup();
    renderWithProviders(<AssetsList />);
    await user.click(await screen.findByTestId('show-deleted-filter'));
    await user.click(await screen.findByText('Include deleted'));
    // Show deleted is part of the filter draft (S21): the list changes on Apply Filters.
    await user.click(screen.getByRole('button', { name: 'Apply Filters' }));

    expect(await screen.findByText('logo.png')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Restore logo.png' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit logo.png' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete logo.png' })).not.toBeInTheDocument();
  });

  it('calls restore for the asset id on Restore', async () => {
    hasPermission.mockImplementation(allAssetPerms);
    assetsState.assets = [asset(5, 'old.png', { deleted_at: '2026-11-02T12:00:00Z' })];
    const user = userEvent.setup();
    renderWithProviders(<AssetsList />);
    await user.click(await screen.findByTestId('show-deleted-filter'));
    await user.click(await screen.findByText('Include deleted'));
    // Show deleted is part of the filter draft (S21): the list changes on Apply Filters.
    await user.click(screen.getByRole('button', { name: 'Apply Filters' }));
    await screen.findByText('old.png');

    await user.click(screen.getByRole('button', { name: 'Restore old.png' }));

    await waitFor(() => {
      expect(restoreAsset).toHaveBeenCalledWith(5);
    });
  });

  it('words name_taken for asset restore', () => {
    const err = {
      response: {
        status: 409,
        data: { error: 'name_taken', data: { code: 'name_taken', kind: 'asset', name: 'logo.png' } },
      },
    };
    expect(describeApiError(err, 'fallback')).toMatch(/live asset "logo\.png" already exists/i);
  });
});