/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const mutateAsync = vi.fn();

vi.mock('../../../../../../hooks/useActions', () => ({
    useResumeAction: () => ({ mutateAsync, isPending: false }),
}));

import { ActionOverdueResumeDialog } from '../ActionOverdueResumeDialog';

describe('ActionOverdueResumeDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mutateAsync.mockResolvedValue({});
    });

    it('resume with overdue_count opens dialog and Skip calls resume with overdue skip', async () => {
        const onClose = vi.fn();
        const onResumed = vi.fn();

        renderWithProviders(
            <ActionOverdueResumeDialog opened actionId={4} overdueCount={2} onClose={onClose} onResumed={onResumed} />,
        );

        expect(screen.getByText(/2 queued jobs became due while this action was paused/)).toBeInTheDocument();
        await userEvent.click(screen.getByLabelText(/Skip them/));
        await userEvent.click(screen.getByRole('button', { name: 'Resume' }));

        expect(mutateAsync).toHaveBeenCalledWith({ actionId: 4, overdue: 'skip' });
        expect(onResumed).toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
    });
});