/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ARMS_HIDDEN_TEXT } from '../../../../../../utils/api-error-texts';

vi.mock('../../../../../../hooks/useActions', () => ({
    useCreateAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useActionDetails: () => ({
        data: undefined,
        isLoading: false,
        isError: true,
        error: {
            response: { status: 403, data: { status: 403, error: 'arms_hidden', data: { code: 'arms_hidden' } } },
        },
    }),
}));

vi.mock('../../../../../../hooks/useLookups', () => ({
    useLookupsByType: () => [],
}));

vi.mock('../../../../../../hooks/useData', () => ({
    useDataTables: () => ({ data: { dataTables: [] } }),
}));

vi.mock('../../../../../../hooks/useInterpolationVariables', () => ({
    useInterpolationVariables: () => ({ data: {} }),
}));

vi.mock('../../../../../../api/admin/group.api', () => ({
    AdminGroupApi: { getAllGroups: vi.fn(async () => []) },
}));

import { ActionFormModal } from '../ActionFormModal';

describe('ActionFormModal arms_hidden', () => {
    it('shows Hidden (randomized) and no action name field', () => {
        renderWithProviders(<ActionFormModal opened mode="edit" actionId={9} onClose={() => undefined} />);
        expect(screen.getByText(ARMS_HIDDEN_TEXT)).toBeInTheDocument();
        expect(screen.queryByLabelText(/Action name/i)).not.toBeInTheDocument();
    });
});