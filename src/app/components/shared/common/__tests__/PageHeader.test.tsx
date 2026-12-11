/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { PageHeader } from '../PageHeader';

describe('PageHeader', () => {
    it("is the screen's main heading (A4: admin screens had no h1)", () => {
        renderWithProviders(<PageHeader title="Groups Management" />);
        expect(screen.getByRole('heading', { level: 1, name: 'Groups Management' })).toBeInTheDocument();
    });

    it('pills the item count next to the title', () => {
        renderWithProviders(<PageHeader title="Groups Management" badge={248} badgeAriaLabel="groups" />);
        expect(screen.getByLabelText('248 groups')).toHaveTextContent('248');
    });

    it('still shows the badge when the count is zero', () => {
        renderWithProviders(<PageHeader title="Groups Management" badge={0} badgeAriaLabel="groups" />);
        expect(screen.getByLabelText('0 groups')).toHaveTextContent('0');
    });

    it('omits the badge when no count is given', () => {
        renderWithProviders(<PageHeader title="Groups Management" />);
        expect(screen.queryByLabelText(/groups$/)).not.toBeInTheDocument();
    });

    it('falls back to the title when no badge aria-label is given', () => {
        renderWithProviders(<PageHeader title="Languages" badge={3} />);
        expect(screen.getByLabelText('3 Languages')).toBeInTheDocument();
    });

    it('shows a placeholder instead of a count while the count loads, never a 0', () => {
        renderWithProviders(<PageHeader title="Roles" badge={undefined} badgeLoading badgeAriaLabel="roles" />);
        expect(screen.getByTestId('page-header-badge-loading')).toBeInTheDocument();
        expect(screen.queryByLabelText(/roles$/)).not.toBeInTheDocument();
        expect(screen.queryByText('0')).not.toBeInTheDocument();
    });

    it('keeps the actions and the subtitle apart, so a long subtitle does not push the actions down', () => {
        renderWithProviders(
            <PageHeader title="Assets" subtitle="A long explanation of what this screen is for and who sees what.">
                <button type="button">Upload</button>
            </PageHeader>,
        );
        const titleRow = screen.getByRole('heading', { level: 1, name: 'Assets' }).parentElement?.parentElement;
        expect(titleRow).toContainElement(screen.getByRole('button', { name: 'Upload' }));
        expect(titleRow).not.toHaveTextContent('A long explanation');
    });

    it('makes the count a fold button for the count tiles when asked', async () => {
        const onToggle = vi.fn();
        renderWithProviders(
            <PageHeader title="Users" badge={84} badgeAriaLabel="users" badgeToggle={{ opened: true, onToggle, controls: 'users-counts' }} />,
        );
        const button = screen.getByRole('button', { name: '84 users, hide counts' });
        expect(button).toHaveAttribute('aria-expanded', 'true');
        expect(button).toHaveAttribute('aria-controls', 'users-counts');
        await userEvent.click(button);
        expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('offers to show the counts again once they are folded', () => {
        renderWithProviders(
            <PageHeader title="Users" badge={84} badgeAriaLabel="users" badgeToggle={{ opened: false, onToggle: vi.fn(), controls: 'users-counts' }} />,
        );
        expect(screen.getByRole('button', { name: '84 users, show counts' })).toHaveAttribute('aria-expanded', 'false');
    });
});
