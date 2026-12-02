/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { MantineProvider } from '@mantine/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { IFormListCompareData, IFormListHistoryData, IFormListRevision } from '../../../../../../shared';

const hoisted = vi.hoisted(() => ({
    history: { data: undefined as unknown },
    compare: { data: undefined as unknown },
}));

vi.mock('../../../../../../hooks/useFormList', () => ({
    useFormListHistory: () => ({ data: hoisted.history.data, isLoading: false, error: null }),
    useFormListVersion: () => ({ data: undefined, isLoading: false, error: null }),
    useFormListCompare: (_target: unknown, from: number | null, to: number | null) => ({
        data: from !== null && to !== null ? hoisted.compare.data : undefined,
        isLoading: false,
        error: null,
    }),
    useFormListRestoreMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('../../../../contexts/PreviewModeContext', () => ({
    usePreviewMode: () => ({ isPreviewMode: false }),
}));

import { FormListHistory } from '../FormListHistory';

function revision(version: number): IFormListRevision {
    return {
        version,
        created_at: '2026-11-27T10:00:00+00:00',
        operation: version === 1 ? 'create' : 'update',
        source: 'form',
        actor_kind: 'user',
        actor: { id: 7, name: 'Bob' },
        impersonated_by: null,
        restored_from_version: null,
        changed_fields: 1,
        is_checkpoint: false,
        content_ref: null,
    };
}

describe('FormListHistory compare shows thumbnails (F180)', () => {
    it('draws each side of an image change from the version it belongs to', async () => {
        const history: IFormListHistoryData = {
            items: [revision(2), revision(1)],
            total: 2,
            page: 1,
            page_size: 20,
            current_version: 2,
        };
        const compare: IFormListCompareData = {
            from_version: 1,
            to_version: 2,
            current_version: 2,
            changes: [
                {
                    field_key: 'portrait',
                    field_label: 'Portrait',
                    language_id: 1,
                    kind: 'file',
                    change: 'changed',
                    before: null,
                    after: null,
                    truncated: false,
                    before_files: [{ index: 0, name: 'old.png', available: true }],
                    after_files: [{ index: 0, name: 'new.png', available: true }],
                },
            ],
        };
        hoisted.history.data = history;
        hoisted.compare.data = compare;

        render(
            <MantineProvider>
                <FormListHistory pageId={11} sectionId={22} recordId={33} canRestore={false} onRestored={vi.fn()} />
            </MantineProvider>,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Compare with current: version 1' }));

        const panel = await screen.findByTestId('form-list-history-compare');
        const thumbs = within(panel).getAllByTestId('form-list-history-thumb');
        expect(thumbs).toHaveLength(2);
        expect(thumbs[0]).toHaveAttribute('alt', 'old.png');
        expect(thumbs[0]).toHaveAttribute('src', expect.stringContaining('/versions/1/'));
        expect(thumbs[1]).toHaveAttribute('alt', 'new.png');
        expect(thumbs[1]).toHaveAttribute('src', expect.stringContaining('/versions/2/'));
    });
});
