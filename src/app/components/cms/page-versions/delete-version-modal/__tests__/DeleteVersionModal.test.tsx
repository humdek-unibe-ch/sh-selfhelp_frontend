/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IPageVersion } from '../../../../../../types/responses/admin/page-version.types';

import { DeleteVersionModal } from '../DeleteVersionModal';

const version: IPageVersion = {
    id: 7,
    id_pages: 1,
    version_number: 3,
    version_name: 'Launch',
    created_by: null,
    created_at: '2026-01-01T00:00:00Z',
    published_at: null,
    metadata: null,
};

describe('DeleteVersionModal (hide)', () => {
    it('uses Hide wording and explains the version stays in history', () => {
        renderWithProviders(
            <DeleteVersionModal opened onClose={vi.fn()} onConfirm={vi.fn()} version={version} />,
        );
        expect(screen.getByRole('dialog', { name: /Hide Version/i })).toBeInTheDocument();
        expect(screen.queryByText(/Delete version/i)).not.toBeInTheDocument();
        expect(screen.getByText(/stays in the history/i)).toBeInTheDocument();
    });

    it('confirms hide with the version name', async () => {
        const onConfirm = vi.fn();
        const user = userEvent.setup();
        renderWithProviders(
            <DeleteVersionModal opened onClose={vi.fn()} onConfirm={onConfirm} version={version} />,
        );
        await user.type(screen.getByLabelText('Confirm Version Name'), 'Launch');
        await user.click(screen.getByRole('button', { name: 'Hide Version' }));
        expect(onConfirm).toHaveBeenCalled();
    });
});