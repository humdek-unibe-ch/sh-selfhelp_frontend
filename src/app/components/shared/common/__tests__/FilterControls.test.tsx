/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { FilterActions } from '../FilterControls';

function renderActions(props: Partial<Parameters<typeof FilterActions>[0]> = {}) {
    return renderWithProviders(
        <FilterActions onApply={vi.fn()} onReset={vi.fn()} onRefresh={vi.fn()} isFetching={false} {...props} />,
    );
}

describe('FilterActions', () => {
    it('lets the buttons wrap onto a new line on a narrow screen instead of cutting them off', () => {
        renderActions();
        const row = screen.getByRole('button', { name: 'Apply Filters' }).parentElement;
        expect(row?.style.getPropertyValue('--group-wrap')).toBe('wrap');
    });

    it('shows the loading state only on Refresh while the list fetches; Apply and Reset keep their labels', () => {
        renderActions({ isFetching: true });
        expect(screen.getByRole('button', { name: 'Refresh' })).toHaveAttribute('data-loading');
        expect(screen.getByRole('button', { name: 'Apply Filters' })).not.toHaveAttribute('data-loading');
        expect(screen.getByRole('button', { name: 'Reset' })).not.toHaveAttribute('data-loading');
    });
});
