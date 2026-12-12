/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * A data table uses the shared admin table: the count bar above and below, the Columns menu, long answers kept
 * to three lines.
 */
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import SingleDataTable from '../SingleDataTable';

const LONG_BIO = 'A researcher who wrote down every step of the study, the reasons for each choice and what went wrong on the way.';

vi.mock('../../../../../../hooks/useData', () => ({
    useDataRows: () => ({
        data: {
            rows: [
                { record_id: 1, name: 'Ada', bio: LONG_BIO, _is_test: true },
                { record_id: 2, name: 'Alan', bio: 'Short' },
            ],
        },
        isLoading: false,
        isFetching: false,
        refetch: vi.fn(),
    }),
    useTableColumns: () => ({
        data: {
            columns: [
                { fieldKey: 'record_id', displayName: 'Record ID', isFile: false },
                { fieldKey: 'name', displayName: 'Name', isFile: false },
                { fieldKey: 'bio', displayName: 'Bio', isFile: false },
            ],
        },
    }),
    useDeleteRecord: () => ({ mutate: vi.fn(), isPending: false }),
    useDeleteTable: () => ({ mutate: vi.fn(), isPending: false }),
    useExportTable: () => ({ mutate: vi.fn(), isPending: false }),
    useEraseDataTable: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useExcludeRecord: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useIncludeRecord: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('../../../../../../hooks/useDataTableOptionLabelMaps', () => ({
    useDataTableOptionLabelMaps: () => ({ data: {} }),
}));

vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: [] }),
}));

vi.mock('../../modals/DataTableEditorModal', () => ({ DataTableEditorModal: () => null }));
vi.mock('../../modals/ConfirmDeleteTableModal', () => ({ ConfirmDeleteTableModal: () => null }));
vi.mock('../../modals/ExportDataTableModal', () => ({ ExportDataTableModal: () => null }));
vi.mock('../../modals/EraseTableModal', () => ({ EraseTableModal: () => null }));
vi.mock('../../modals/RecordExclusionModal', () => ({ RecordExclusionModal: () => null }));

function renderTable(tableName: string) {
    return renderWithProviders(
        <SingleDataTable formId={1} tableName={tableName} displayName="People" selectedUserId={-1} showDeletedRows={false} selectedLanguageId={2} />,
    );
}

const countBars = () =>
    screen.getAllByText((_, element) => element?.tagName === 'P' && /^Showing 1.2 of 2 records$/.test(element.textContent ?? ''));

describe('SingleDataTable on the shared admin table', () => {
    it('shows the record count in the bars above and below the rows, not in the title', () => {
        renderTable('people_count');
        expect(countBars()).toHaveLength(2);
        expect(screen.getByText('(people_count)')).toBeInTheDocument();
    });

    it('lets the person hide a data column in the Columns menu, but not the first one', async () => {
        renderTable('people_columns');
        await userEvent.click(screen.getByRole('button', { name: /^Columns/ }));
        expect(await screen.findByRole('checkbox', { name: 'Record ID' })).toBeDisabled();
        await userEvent.click(screen.getByRole('checkbox', { name: 'Bio' }));
        expect(screen.queryByRole('columnheader', { name: /Bio/ })).not.toBeInTheDocument();
        expect(screen.getByRole('columnheader', { name: /Name/ })).toBeInTheDocument();
    });

    it('keeps a long answer to three lines and shows the whole text on hover', async () => {
        renderTable('people_long');
        const cell = screen.getByText(LONG_BIO);
        expect(cell).toHaveAttribute('data-line-clamp', 'true');
        expect(screen.getByText('Short')).not.toHaveAttribute('data-line-clamp');
        await userEvent.hover(cell);
        expect(await screen.findByRole('tooltip')).toHaveTextContent(LONG_BIO);
    });

    it('shows the Test badge in the row actions', () => {
        renderTable('people_badges');
        const adaRow = screen.getByText('Ada').closest('tr') as HTMLElement;
        expect(within(adaRow).getByText('Test')).toBeInTheDocument();
    });
});
