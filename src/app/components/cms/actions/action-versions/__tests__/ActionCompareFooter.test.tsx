/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ARMS_HIDDEN_EXPLANATION } from '../../../../../../utils/api-error-texts';
import { ActionCompareFooter } from '../ActionCompareFooter';

const compare = vi.hoisted(() => ({
    result: {} as Record<string, unknown>,
}));

vi.mock('../../../../../../hooks/useActions', () => ({
    useActionCompare: () => compare.result,
}));

describe('ActionCompareFooter', () => {
    it('shows ARMS_HIDDEN_EXPLANATION on 403 arms_hidden', () => {
        compare.result = {
            data: undefined,
            isLoading: false,
            isError: true,
            error: { response: { status: 403, data: { error: 'arms_hidden' } } },
        };
        renderWithProviders(<ActionCompareFooter actionId={3} fromVersion={1} toVersion={3} />);
        expect(screen.getByTestId('action-compare-error')).toHaveTextContent(ARMS_HIDDEN_EXPLANATION);
    });

    it('lists only the values that differ when the server sends a whole part as JSON text', () => {
        const before = JSON.stringify({
            randomization_mode: 'sticky',
            blocks: [{ key: 'aaa', block_name: 'Arm A' }, { key: 'bbb', block_name: 'Arm B' }],
        });
        const after = JSON.stringify({
            randomization_mode: 'per_trigger',
            blocks: [{ key: 'aaa', block_name: 'Arm A' }, { key: 'bbb', block_name: 'Arm B' }],
        });
        compare.result = {
            data: {
                from_version: 2,
                to_version: 3,
                current_version: 3,
                changes: [{ part: 'config', label: 'Blocks and jobs', language_id: null, before, after }],
            },
            isLoading: false,
            isError: false,
            error: null,
        };
        renderWithProviders(<ActionCompareFooter actionId={2} fromVersion={2} toVersion={3} />);

        expect(screen.getByText('Blocks and jobs')).toBeInTheDocument();
        const values = screen.getByTestId('action-compare-values');
        expect(values).toHaveTextContent('randomization_mode: "sticky" → "per_trigger"');
        expect(values).not.toHaveTextContent('Arm A');
    });
});
