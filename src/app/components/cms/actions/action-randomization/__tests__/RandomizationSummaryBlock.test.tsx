/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { RandomizationSummaryBlock } from '../RandomizationSummaryBlock';

describe('RandomizationSummaryBlock', () => {
    beforeEach(() => {
        vi.stubGlobal('navigator', {
            ...navigator,
            clipboard: { writeText: vi.fn(async () => undefined) },
        });
    });

    it('shows summary and seed and copies the summary', async () => {
        renderWithProviders(
            <RandomizationSummaryBlock randomizationSummary={'Line one\nLine two'} randomSeed="seed-abc" />,
        );
        expect(screen.getByText(/Line one/)).toBeInTheDocument();
        expect(screen.getByText('seed-abc')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Copy summary/i }));
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Line one\nLine two');
    });
});