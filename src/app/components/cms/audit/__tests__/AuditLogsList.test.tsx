/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

vi.mock('../../../../../hooks/useAuditLogs', () => ({
    useAuditLogs: () => ({
        data: { logs: [], pagination: { total: 0, page: 1, pageSize: 20, totalPages: 1 } },
        isFetching: false,
        error: null,
        refetch: vi.fn(),
    }),
}));
vi.mock('../../../../../hooks/useLookups', () => ({ useLookupsByType: () => [] }));

import { AuditLogsList } from '../audit-logs-list/AuditLogsList';
import { FilterToggleButton } from '../../../shared/common/FilterControls';
import type { IAuditLogsListParams } from '../../../../../types/responses/admin/audit.types';

/** The list with the page's header Filters button, as the Audit Logs page puts them together. */
function Screen() {
    const [filters, setFilters] = useState<IAuditLogsListParams>({ page: 1, pageSize: 20 });
    return (
        <>
            <FilterToggleButton screenId="audit-logs" appliedCount={0} />
            <AuditLogsList filters={filters} setFilters={setFilters} />
        </>
    );
}

/**
 * The audit log list follows the other list screens: the filter card is folded until the header Filters button
 * opens it, rows per page sits in it, and the table is the shared admin table with its page bars and Columns panel.
 */
describe('Audit log list', () => {
    beforeEach(() => localStorage.clear());

    it('opens the filter card from the Filters button, with rows per page in it', async () => {
        renderWithProviders(<Screen />);
        const toggle = screen.getByRole('button', { name: 'Filters' });
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(toggle);
        expect(await screen.findByRole('combobox', { name: 'Resource type' })).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'Rows per page' })).toHaveValue('20');
        expect(screen.getByRole('button', { name: /Apply Filters/i })).toBeDisabled();
    });

    it('uses the shared table: page bar on top, Columns panel, empty state', () => {
        renderWithProviders(<Screen />);
        expect(screen.getByRole('button', { name: /Columns \(4 hidden\)/ })).toBeInTheDocument();
        expect(screen.getByText('No audit logs found')).toBeInTheDocument();
        expect(screen.getAllByText(/audit logs/).length).toBeGreaterThan(0);
    });
});
