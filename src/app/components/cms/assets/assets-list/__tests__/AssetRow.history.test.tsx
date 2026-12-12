/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Table } from '@mantine/core';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IAsset } from '../../../../../../api/admin/asset.api';
import { AssetTreeProvider, type IAssetTreeContext } from '../assets-tree.context';

const listMock = vi.fn();

vi.mock('../../../../../../api/admin/revision-history.api', () => ({
  AdminRevisionHistoryApi: { list: (...args: unknown[]) => listMock(...args) },
}));

const asset: IAsset = {
  id: 9,
  uuid: '99999999-1111-4111-8111-111111111111',
  name: 'banner.png',
  url: '/cms-api/v1/assets/banner',
  mime_type: 'image/png',
  size: 1,
  translations: [],
  folder_id: null,
  roles: [],
  groups: [],
  can_view: true,
  can_update: true,
  can_delete: true,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

function tree(overrides: Partial<IAssetTreeContext> = {}): IAssetTreeContext {
  return {
    folders: [],
    permissions: { canCreate: false, canRead: true, canUpdate: true, canDelete: true },
    expanded: new Set(),
    toggleExpanded: vi.fn(),
    selected: new Map(),
    selectedRef: { current: new Map() },
    toggleSelected: vi.fn(),
    onEditAsset: vi.fn(),
    onDeleteAsset: vi.fn(),
    deletingAssetId: null,
    onRestoreAsset: vi.fn(),
    restoringAssetId: null,
    onRestoreFolder: vi.fn(),
    restoringFolderId: null,
    renamingId: null,
    onRename: vi.fn(),
    onCancelRename: vi.fn(),
    creatingIn: undefined,
    onCreateFolder: vi.fn(),
    onCancelCreate: vi.fn(),
    onStartRename: vi.fn(),
    onNewSubfolder: vi.fn(),
    onUploadHere: vi.fn(),
    onMoveFolder: vi.fn(),
    onSetAccess: vi.fn(),
    onDeleteFolder: vi.fn(),
    dragEnabled: false,
    dragState: { drag: null, targetFolderId: undefined },
    dropInsideIds: new Set(),
    ...overrides,
  };
}

import { AssetRow } from '../AssetRow';

describe('AssetRow history', () => {
  beforeEach(() => {
    listMock.mockReset();
    listMock.mockResolvedValue({ current_version: 1, total: 0, page: 1, page_size: 20, items: [] });
  });

  it('opens RevisionHistoryModal and loads asset history', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AssetTreeProvider value={tree()}>
        <Table>
          <Table.Tbody>
            <AssetRow asset={asset} depth={0} />
          </Table.Tbody>
        </Table>
      </AssetTreeProvider>,
    );

    await user.click(screen.getByRole('button', { name: /^History of / }));

    await waitFor(() => {
      expect(listMock).toHaveBeenCalledWith('asset', 9, 1, 20);
    });
    expect(screen.getByText(/History · asset banner\.png/i)).toBeInTheDocument();
  });
});