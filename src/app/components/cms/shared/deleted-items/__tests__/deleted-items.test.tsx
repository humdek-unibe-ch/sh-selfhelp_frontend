/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { DeletedBadge, RestoreActionIcon, ShowDeletedSwitch } from '..';

describe('shared deleted-items parts (contract C3)', () => {
    it('the switch reports what the person chose', async () => {
        const onChange = vi.fn();
        renderWithProviders(<ShowDeletedSwitch checked={false} onChange={onChange} itemsLabel="groups" />);

        await userEvent.click(screen.getByRole('switch', { name: /Show deleted/ }));

        expect(onChange).toHaveBeenCalledWith(true);
        expect(screen.getByText('Include deleted groups, so they can be restored.')).toBeInTheDocument();
    });

    it('the badge says "Deleted"', () => {
        renderWithProviders(<DeletedBadge deletedAt="2026-11-20T10:00:00Z" />);
        expect(screen.getByTestId('deleted-badge')).toHaveTextContent('Deleted');
    });

    it('the restore button is named for what it restores and fires once per click', async () => {
        const onRestore = vi.fn();
        renderWithProviders(<RestoreActionIcon itemLabel="group" onRestore={onRestore} />);

        await userEvent.click(screen.getByRole('button', { name: 'Restore group' }));

        expect(onRestore).toHaveBeenCalledTimes(1);
    });
});
