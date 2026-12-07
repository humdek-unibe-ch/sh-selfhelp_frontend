/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { PreviewModeProvider } from '../../../contexts/PreviewModeContext';
import { PreviewModeToggle } from '../PreviewModeToggle';

function renderToggle(initialPreviewMode: boolean, compact = false) {
    return renderWithProviders(
        <PreviewModeProvider initialPreviewMode={initialPreviewMode}>
            <PreviewModeToggle compact={compact} />
        </PreviewModeProvider>,
    );
}

describe('PreviewModeToggle', () => {
    it('starts in published mode when preview is off', () => {
        renderToggle(false);

        expect(screen.getByRole('button', { name: 'Showing published content, click to show draft' })).toHaveAttribute('aria-pressed', 'false');
    });

    it('starts in draft mode when preview is on', () => {
        renderToggle(true);

        expect(screen.getByRole('button', { name: 'Showing draft content, click to show published' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('swaps aria label when toggled', async () => {
        renderToggle(false);

        await userEvent.click(screen.getByRole('button', { name: 'Showing published content, click to show draft' }));

        expect(screen.getByRole('button', { name: 'Showing draft content, click to show published' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('compact mode toggles with preview label', async () => {
        renderToggle(false, true);

        const button = screen.getByRole('button', { name: 'Preview Mode' });
        expect(button).toHaveAttribute('aria-pressed', 'false');

        await userEvent.click(button);

        const draft = screen.getByRole('button', { name: 'Preview Mode' });
        expect(draft).toHaveAttribute('aria-pressed', 'true');
    });
});
