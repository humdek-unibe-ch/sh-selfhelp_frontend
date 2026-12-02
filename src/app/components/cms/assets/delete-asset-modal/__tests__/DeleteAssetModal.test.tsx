/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { DeleteAssetModal } from '../DeleteAssetModal';
import { CAN_BE_RESTORED_TEXT } from '../../../shared/deleted-items';

describe('DeleteAssetModal', () => {
  it('explains the asset can be restored and does not claim permanence', () => {
    renderWithProviders(
      <DeleteAssetModal opened onClose={vi.fn()} onConfirm={vi.fn()} assetName="logo.png" />,
    );

    expect(screen.getByText(CAN_BE_RESTORED_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/permanently/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/cannot be undone/i)).not.toBeInTheDocument();
  });
});