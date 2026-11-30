/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IPageVersion } from '../../../../../../types/responses/admin/page-version.types';

vi.mock('../../../../../../hooks/useUnpublishedChanges', () => ({
    useUnpublishedChanges: () => ({ data: { has_unpublished_changes: false }, isLoading: false }),
}));
vi.mock('../../../../../../hooks/useSectionUtility', () => ({
    useSectionPages: () => ({ data: [], isLoading: false }),
}));
vi.mock('../../../../../../hooks/usePageDetails', () => ({
    usePageSections: () => ({ data: { sections: [] } }),
}));

const deleteVersion = vi.fn();

vi.mock('../../../../../../api/admin/page-version.api', () => ({
    PageVersionApi: {
        deleteVersion: (...args: unknown[]) => deleteVersion(...args),
    },
}));

import { PublishingPanel } from '../PublishingPanel';

const draftVersion: IPageVersion = {
    id: 11,
    id_pages: 1,
    version_number: 2,
    version_name: 'Draft v2',
    created_by: null,
    created_at: '2026-02-01T00:00:00Z',
    published_at: null,
    metadata: null,
};

describe('PublishingPanel hide version', () => {
    it('shows Hide controls and calls delete route on confirm', async () => {
        const onDelete = vi.fn();
        const user = userEvent.setup();
        renderWithProviders(
            <PublishingPanel
                pageId={1}
                versions={[draftVersion]}
                currentPublishedVersionId={null}
                isLoading={false}
                error={null}
                onPublishNew={vi.fn()}
                onPublishSpecific={vi.fn()}
                onDelete={onDelete}
                isPublishing={false}
                allowDeleteVersions
                canDeleteVersions
            />,
        );

        expect(screen.queryByText(/Delete version/i)).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Hide version' }));
        expect(screen.getByRole('dialog', { name: /Hide Version/i })).toBeInTheDocument();
        await user.type(screen.getByLabelText('Confirm Version Name'), 'Draft v2');
        await user.click(screen.getByRole('button', { name: 'Hide Version' }));
        expect(onDelete).toHaveBeenCalledWith(11);
    });
});