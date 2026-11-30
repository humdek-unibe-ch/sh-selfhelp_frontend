/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { CAN_BE_RESTORED_TEXT } from '../../shared/deleted-items';
import { DeleteCmsAppModal } from '../DeleteCmsAppModal';

vi.mock('../../../../../hooks/useCmsApps', () => ({
    useDeleteCmsAppMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe('DeleteCmsAppModal', () => {
    it('uses mark-deleted wording', () => {
        renderWithProviders(
            <DeleteCmsAppModal opened onClose={vi.fn()} appId={1} appName="Demo" appSlug="demo" />,
        );

        expect(screen.getByText(CAN_BE_RESTORED_TEXT)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /mark deleted/i })).toBeInTheDocument();
    });
});