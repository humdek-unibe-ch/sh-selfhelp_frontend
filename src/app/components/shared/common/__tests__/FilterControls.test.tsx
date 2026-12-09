/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { FilterActions, sameFilterValues } from '../FilterControls';

function renderActions(props: Partial<Parameters<typeof FilterActions>[0]> = {}) {
    return renderWithProviders(
        <FilterActions onApply={vi.fn()} onReset={vi.fn()} onRefresh={vi.fn()} {...props} />,
    );
}

describe('FilterActions', () => {
    it('lets the buttons wrap onto a new line on a narrow screen instead of cutting them off', () => {
        renderActions();
        const row = screen.getByRole('button', { name: 'Apply Filters' }).parentElement;
        expect(row?.style.getPropertyValue('--group-wrap')).toBe('wrap');
    });

    it('spins Refresh only while a reload the person pressed runs; Apply and Reset keep their labels', async () => {
        let finish: () => void = () => {};
        const onRefresh = vi.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
        renderActions({ onRefresh });
        const refresh = screen.getByRole('button', { name: 'Refresh' });
        expect(refresh).not.toHaveAttribute('data-loading');

        await userEvent.click(refresh);
        expect(refresh).toHaveAttribute('data-loading');
        expect(screen.getByRole('button', { name: 'Apply Filters' })).not.toHaveAttribute('data-loading');
        expect(screen.getByRole('button', { name: 'Reset' })).not.toHaveAttribute('data-loading');

        await act(async () => { finish(); });
        expect(refresh).not.toHaveAttribute('data-loading');
    });
});

describe('sameFilterValues', () => {
    it('treats a draft with the same values as unchanged, even when it is a new object', () => {
        expect(sameFilterValues({ search: 'anna', page: 1 }, { search: 'anna', page: 1 })).toBe(true);
    });

    it('treats empty string, null and undefined as the same "no filter"', () => {
        expect(sameFilterValues({ search: '', status: null }, { status: undefined })).toBe(true);
    });

    it('compares lists and dates by value', () => {
        expect(sameFilterValues({ groups: [1, 2], from: new Date(2026, 6, 13) }, { groups: [1, 2], from: new Date(2026, 6, 13) })).toBe(true);
        expect(sameFilterValues({ groups: [1, 2] }, { groups: [2, 1] })).toBe(false);
    });

    it('sees a real change', () => {
        expect(sameFilterValues({ search: 'anna' }, { search: 'ben' })).toBe(false);
        expect(sameFilterValues({ search: 'anna' }, {})).toBe(false);
    });
});
