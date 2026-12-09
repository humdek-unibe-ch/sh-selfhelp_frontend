/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { AdminTableFooter } from '../AdminTableFooter';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();

type TFooterProps = Parameters<typeof AdminTableFooter>[0];

function setup(overrides: Partial<TFooterProps> = {}) {
    const onPageChange = vi.fn();
    const props: TFooterProps = {
        totalCount: 248,
        itemLabel: 'users',
        pagination: { page: 1, pageSize: 8, totalPages: 31, onPageChange },
        ...overrides,
    };
    renderWithProviders(<AdminTableFooter {...props} />);
    return { onPageChange };
}

describe('AdminTableFooter', () => {
    it('summarises the visible range out of the total item count', () => {
        setup();
        expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 1–8 of 248 users');
    });

    it('summarises the range for a later page', () => {
        setup({ pagination: { page: 3, pageSize: 8, totalPages: 31, onPageChange: vi.fn() } });
        expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 17–24 of 248 users');
    });

    it('clamps the range end to the total on a partial last page', () => {
        setup({ pagination: { page: 31, pageSize: 8, totalPages: 31, onPageChange: vi.fn() } });
        expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 241–248 of 248 users');
    });

    it('reports an empty result set instead of a zero range', () => {
        setup({ totalCount: 0 });
        expect(screen.getByText('No users')).toBeInTheDocument();
        expect(screen.queryByText(/Showing/)).not.toBeInTheDocument();
    });

    it('requests the page the user picks in the pager', async () => {
        const user = userEvent.setup();
        const { onPageChange } = setup();
        await user.click(screen.getByRole('button', { name: '2' }));
        expect(onPageChange).toHaveBeenCalledWith(2);
    });

    describe('without pagination', () => {
        it('summarises the total count alone and renders no pager', () => {
            setup({ totalCount: 12, itemLabel: 'plugins', pagination: undefined });
            expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 12 plugins');
            expect(screen.queryByRole('button', { name: '1' })).not.toBeInTheDocument();
        });

        it('still reports an empty result set', () => {
            setup({ totalCount: 0, itemLabel: 'plugins', pagination: undefined });
            expect(screen.getByText('No plugins')).toBeInTheDocument();
        });
    });

    it('offers rows per page next to the pager when the screen can change it, and reports the number at once', async () => {
        const onPageSizeChange = vi.fn();
        renderWithProviders(
            <AdminTableFooter
                totalCount={248}
                itemLabel="users"
                pagination={{ page: 1, pageSize: 20, totalPages: 13, onPageChange: vi.fn(), onPageSizeChange }}
            />,
        );
        const select = screen.getByRole('combobox', { name: 'Rows per page' });
        expect(select).toHaveValue('20');
        await userEvent.click(select);
        await userEvent.click(await screen.findByText('50'));
        expect(onPageSizeChange).toHaveBeenCalledWith(50);
    });

    it('shows no rows-per-page choice when the screen does not offer it', () => {
        setup();
        expect(screen.queryByRole('combobox', { name: 'Rows per page' })).not.toBeInTheDocument();
    });
});
