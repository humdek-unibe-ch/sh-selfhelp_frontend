/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { MantineProvider } from '@mantine/core';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { IFormListHistoryData, IFormListRevision } from '../../../../../../shared';

const history: { data: IFormListHistoryData } = { data: { items: [], total: 0, page: 1, page_size: 20, current_version: 2 } };

vi.mock('../../../../../../hooks/useFormList', () => ({
    useFormListHistory: () => ({ data: history.data, isLoading: false, error: null }),
    useFormListVersion: () => ({ data: undefined, isLoading: false, error: null }),
    useFormListCompare: () => ({ data: undefined, isLoading: false, error: null }),
    useFormListRestoreMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('../../../../contexts/PreviewModeContext', () => ({
    usePreviewMode: () => ({ isPreviewMode: false }),
}));

import { FormListHistory } from '../FormListHistory';

function onBehalfRevision(): IFormListRevision {
    return {
        version: 1,
        created_at: '2026-11-27T10:00:00+00:00',
        operation: 'create',
        source: 'form',
        actor_kind: 'on_behalf',
        actor: { id: 7, name: 'Bob' },
        impersonated_by: null,
        restored_from_version: null,
        changed_fields: 1,
        is_checkpoint: false,
        content_ref: null,
    };
}

describe('FormListHistory on behalf', () => {
    it('renders Created on behalf by Bob via form', () => {
        history.data = { ...history.data, items: [onBehalfRevision()], total: 1 };
        render(
            <MantineProvider>
                <FormListHistory pageId={1} sectionId={2} recordId={3} canRestore={false} onRestored={vi.fn()} />
            </MantineProvider>,
        );
        expect(screen.getByText('Created on behalf by Bob via form')).toBeInTheDocument();
    });
});