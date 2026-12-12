/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { BackButton } from '../BackButton';
import { PageHeader } from '../PageHeader';

describe('BackButton', () => {
    it('is a link to the list it returns to', () => {
        renderWithProviders(<BackButton label="All apps" href="/admin/cms-apps" />);
        expect(screen.getByRole('link', { name: 'All apps' })).toHaveAttribute('href', '/admin/cms-apps');
    });

    it('is a button for a back step inside the same screen', async () => {
        const onClick = vi.fn();
        renderWithProviders(<BackButton label="All surveys" onClick={onClick} />);
        await userEvent.click(screen.getByRole('button', { name: 'All surveys' }));
        expect(onClick).toHaveBeenCalledTimes(1);
    });
});

describe('PageHeader back', () => {
    it('puts the back step before the page title', () => {
        renderWithProviders(<PageHeader title="Timeline" back={{ label: 'All users', href: '/admin/users' }} />);
        const back = screen.getByRole('link', { name: 'All users' });
        const title = screen.getByRole('heading', { level: 1, name: 'Timeline' });
        expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('has no back step unless asked', () => {
        renderWithProviders(<PageHeader title="Users" />);
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });
});
