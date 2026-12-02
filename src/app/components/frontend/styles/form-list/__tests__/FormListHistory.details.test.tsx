/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { MantineProvider } from '@mantine/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { IFormListHistoryData, IFormListRevision, IFormListVersionData } from '../../../../../../shared';

const hoisted = vi.hoisted(() => ({
    history: { data: undefined as unknown },
    version: { data: undefined as unknown },
}));

vi.mock('../../../../../../hooks/useFormList', () => ({
    useFormListHistory: () => ({ data: hoisted.history.data, isLoading: false, error: null }),
    useFormListVersion: (_target: unknown, version: number | null) => ({
        data: version !== null ? hoisted.version.data : undefined,
        isLoading: false,
        error: null,
    }),
    useFormListCompare: () => ({ data: undefined, isLoading: false, error: null }),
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

describe('FormListHistory version details (F390)', () => {
    it('draws the file a version replaced from the version before it, and the new file from the version itself', async () => {
        const history: IFormListHistoryData = {
            items: [revision(2), revision(1)],
            total: 2,
            page: 1,
            page_size: 20,
            current_version: 2,
        };
        const version: IFormListVersionData = {
            revision: {
                revision: revision(2),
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
            },
            state: {
                version: 2,
                current_version: 2,
                fields: [
                    { field_key: 'portrait', field_label: 'Portrait', language_id: 1, kind: 'file', value: null, files: [{ index: 0, name: 'new.png', available: true }] },
                ],
            },
        };
        hoisted.history.data = history;
        hoisted.version.data = version;

        render(
            <MantineProvider>
                <FormListHistory pageId={11} sectionId={22} recordId={33} canRestore={false} onRestored={vi.fn()} />
            </MantineProvider>,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Details of version 2' }));

        const panel = await screen.findByTestId('form-list-history-version');
        const thumbs = within(panel).getAllByTestId('form-list-history-thumb');
        expect(thumbs).toHaveLength(2);
        expect(thumbs[0]).toHaveAttribute('alt', 'old.png');
        expect(thumbs[0]).toHaveAttribute('src', expect.stringContaining('/versions/1/'));
        expect(thumbs[1]).toHaveAttribute('alt', 'new.png');
        expect(thumbs[1]).toHaveAttribute('src', expect.stringContaining('/versions/2/'));
    });
});
