/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { IconBan, IconCircleCheck, IconUsers } from '@tabler/icons-react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { StatusTiles, type IStatusTile } from '../StatusTiles';

function tiles(total?: number, active?: number, blocked?: number): IStatusTile[] {
    return [
        { key: undefined, label: 'Total users', count: total, color: 'blue', icon: IconUsers },
        { key: 'active', label: 'Active', count: active, color: 'green', icon: IconCircleCheck },
        { key: 'blocked', label: 'Blocked', count: blocked, color: 'red', icon: IconBan },
    ];
}

function renderTiles(props: Partial<Parameters<typeof StatusTiles>[0]> = {}) {
    const { container } = renderWithProviders(
        <StatusTiles
            noun="users"
            tiles={tiles(84, 43, 12)}
            isLoading={false}
            activeKey={undefined}
            {...props}
        />,
    );
    return container;
}

describe('StatusTiles', () => {
    it('adds an "Other" tile for the statuses without a tile, so the counts add up', () => {
        renderTiles();

        expect(screen.getByText('Other')).toBeInTheDocument();
        expect(screen.getByText('29')).toBeInTheDocument();
    });

    it('has no "Other" tile when the statuses cover the total', () => {
        renderTiles({ tiles: tiles(55, 43, 12) });

        expect(screen.queryByText('Other')).not.toBeInTheDocument();
    });

    it('reports counts rather than offering controls; the filter card and Apply Filters filter', () => {
        renderTiles();

        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('outlines only the tile of the applied status', () => {
        const container = renderTiles({ activeKey: 'blocked' });

        const outlined = container.querySelectorAll('[data-active]');
        expect(outlined).toHaveLength(1);
        expect(outlined[0]).toHaveTextContent('Blocked');
    });

    it('shows placeholders, not zeros, while the counts load', () => {
        renderTiles({ tiles: tiles(), isLoading: true });

        expect(screen.queryByText('0')).not.toBeInTheDocument();
        expect(screen.queryByText('Other')).not.toBeInTheDocument();
    });

    it('says the counts failed and shows "—" instead of a 0 that reads as "no users"', () => {
        renderTiles({ tiles: tiles(), isError: true });

        expect(screen.getByText(/Could not load the users counts/)).toBeInTheDocument();
        expect(screen.getAllByText('—')).toHaveLength(3);
        expect(screen.queryByText('0')).not.toBeInTheDocument();
    });

    it('keeps the "Other" tile in place while loading when the statuses never cover the total, so the row does not jump', () => {
        renderTiles({ isLoading: true, alwaysShowOther: true, tiles: tiles(undefined, undefined, undefined) });
        expect(screen.getByText('Other')).toBeInTheDocument();
        expect(screen.getAllByText(/Total users|Active|Blocked|Other/)).toHaveLength(4);
    });

    it('shows an "Other" tile of 0 when asked to keep it and the statuses add up', () => {
        renderTiles({ alwaysShowOther: true, tiles: tiles(55, 43, 12) });
        expect(screen.getByText('Other').previousElementSibling).toHaveTextContent('0');
    });

    it('folds away when closed, under the id the header count controls', () => {
        renderTiles({ id: 'users-counts', opened: false });
        expect(document.getElementById('users-counts')).toBeInTheDocument();
        expect(screen.queryByText('Total users')).not.toBeVisible();
    });
});
