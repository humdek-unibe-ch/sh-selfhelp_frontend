/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { DeletedBadge, RestoreActionIcon, ShowDeletedSwitch } from '..';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();

describe('shared deleted-items parts (contract C3)', () => {
    it('in a filter card it is a select like the other filters, and reports what the person chose', async () => {
        const onChange = vi.fn();
        renderWithProviders(<ShowDeletedSwitch checked={false} onChange={onChange} itemsLabel="groups" />);

        const select = screen.getByRole('combobox', { name: 'Deleted groups' });
        expect(select).toHaveValue('Hide deleted');
        await userEvent.click(select);
        await userEvent.click(await screen.findByText('Include deleted'));

        expect(onChange).toHaveBeenCalledWith(true);
    });

    it('beside the switch where there is no filter row (sidebar)', async () => {
        const onChange = vi.fn();
        renderWithProviders(<ShowDeletedSwitch checked={false} onChange={onChange} itemsLabel="pages" layout="inline" />);
        expect(screen.getByText('Include deleted pages, so they can be restored.')).toBeVisible();
        await userEvent.click(screen.getByRole('switch', { name: /Show deleted/ }));
        expect(onChange).toHaveBeenCalledWith(true);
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
