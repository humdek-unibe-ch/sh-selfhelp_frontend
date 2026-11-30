/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

vi.mock('../../../../../../hooks/useRevisionHistory', () => ({
    useRevisionHistory: () => ({
        data: {
            current_version: 4,
            items: [{ version: 2, created_at: '2026-01-01T00:00:00.000Z', operation: 'update', actor_kind: 'user' }],
            total: 1,
            page: 1,
            page_size: 20,
        },
        isLoading: false,
        isError: false,
        error: null,
    }),
}));

const compareFn = vi.fn();

vi.mock('../../../../../../hooks/useActions', () => ({
    useActionCompare: (_id: number, from: number | null, to: number | null) => {
        compareFn(from, to);
        if (from === 2 && to === 4) {
            return {
                data: {
                    from_version: 2,
                    to_version: 4,
                    current_version: 4,
                    changes: [{ part: 'name', label: 'Name', language_id: null, before: 'Old', after: 'New' }],
                },
                isLoading: false,
                isError: false,
            };
        }
        return { data: undefined, isLoading: false, isError: false };
    },
}));

vi.mock('../../../../shared/history', async () => {
    const React = await import('react');
    const { useRevisionHistory } = await import('../../../../../../hooks/useRevisionHistory');
    return {
        RevisionHistoryModal: ({
            renderActions,
            footer,
            title,
        }: {
            renderActions?: (item: { version: number }) => React.ReactNode;
            footer?: React.ReactNode;
            title: string;
        }) => {
            const history = useRevisionHistory('action', 1);
            const item = history.data?.items[0];
            return (
                <div data-testid="versions-modal">
                    <h2>{title}</h2>
                    {item && renderActions?.(item)}
                    {footer}
                </div>
            );
        },
    };
});

import { ActionVersionsModal } from '../ActionVersionsModal';

describe('ActionVersionsModal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('opens shared history for kind action and compare with current shows changes', async () => {
        renderWithProviders(<ActionVersionsModal opened onClose={() => undefined} actionId={7} actionName="Reminder" />);
        expect(screen.getByText(/Versions · Reminder/)).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Compare with current' }));
        expect(compareFn).toHaveBeenCalledWith(2, 4);
        expect(await screen.findByText(/Old → New/)).toBeInTheDocument();
    });
});