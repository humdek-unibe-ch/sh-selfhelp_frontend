/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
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

/**
 * The audit log list follows the other list screens: the filter card is always shown (no "Filters" toggle),
 * rows per page sits in it, and the table is the shared admin table with its page bars and Columns panel.
 */
describe('Audit log list', () => {
    it('shows the filter card with rows per page without a Filters toggle', () => {
        renderWithProviders(<AuditLogsList />);
        expect(screen.queryByRole('button', { name: /^Filters$/ })).not.toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'Resource type' })).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'Rows per page' })).toHaveValue('20');
        expect(screen.getByRole('button', { name: /Apply Filters/i })).toBeDisabled();
    });

    it('uses the shared table: page bar on top, Columns panel, empty state', () => {
        renderWithProviders(<AuditLogsList />);
        expect(screen.getByRole('button', { name: /Columns \(4 hidden\)/ })).toBeInTheDocument();
        expect(screen.getByText('No audit logs found')).toBeInTheDocument();
        expect(screen.getAllByText(/audit logs/).length).toBeGreaterThan(0);
    });
});
