/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '@mantine/core';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { EmptyState } from '../EmptyState';

describe('EmptyState', () => {
    it('offers the one step that gets the person going', async () => {
        const onReset = vi.fn();
        renderWithProviders(
            <EmptyState title="Nothing matches these filters" description="Try another type." action={<Button onClick={onReset}>Show everything</Button>} />,
        );
        await userEvent.click(screen.getByRole('button', { name: 'Show everything' }));
        expect(onReset).toHaveBeenCalledTimes(1);
    });

    it('shows no button when there is no next step', () => {
        renderWithProviders(<EmptyState title="Nothing yet" description="Nothing has happened." />);
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
});
