/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import type { IAdminNavigationMenuItem } from '../../../../../api/admin/navigation.api';
import type { IRevisionHistoryData } from '../../../../../shared';

const historyList = vi.hoisted(() => vi.fn());

vi.mock('../../../../../api/admin/revision-history.api', () => ({
    AdminRevisionHistoryApi: {
        list: historyList,
    },
}));

vi.mock('@atlaskit/pragmatic-drag-and-drop/element/adapter', () => ({
    draggable: () => () => {},
    dropTargetForElements: () => () => {},
    monitorForElements: () => () => {},
}));

vi.mock('@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge', () => ({
    attachClosestEdge: (data: unknown) => data,
    extractClosestEdge: () => null,
}));

vi.mock('@atlaskit/pragmatic-drag-and-drop-react-drop-indicator/box', () => ({
    DropIndicator: () => null,
}));

import { NavigationMenuItemsList } from '../NavigationMenuItemsList';

const HISTORY: IRevisionHistoryData = {
    current_version: 2,
    total: 1,
    page: 1,
    page_size: 20,
    items: [
        {
            version: 2,
            created_at: '2026-12-01T10:00:00+00:00',
            operation: 'update',
            source: 'admin',
            actor_kind: 'user',
            actor: { id: 5, name: 'Ana' },
            changed_fields: 1,
            is_checkpoint: false,
        },
    ],
};

function menuItem(overrides: Partial<IAdminNavigationMenuItem> & { id: number }): IAdminNavigationMenuItem {
    return {
        parent_item_id: null,
        item_type: 'external_url',
        page_id: null,
        external_url: 'https://example.com',
        icon: null,
        mobile_icon: null,
        label: 'Legal',
        position: overrides.id,
        layer: null,
        is_active: true,
        ...overrides,
    };
}

describe('NavigationMenuItemsList history', () => {
    beforeEach(() => {
        historyList.mockReset();
        historyList.mockResolvedValue(HISTORY);
    });

    it('opens the shared history modal for a menu item (C7)', async () => {
        const item = menuItem({ id: 42 });
        renderWithProviders(
            <NavigationMenuItemsList
                menuKey="web_header"
                items={[item]}
                nestedItems={[{ ...item, depth: 0 }]}
                pageById={new Map()}
                resolvedLabelByItemId={new Map([[42, 'Legal']])}
                highlightedItemId={null}
                canUpdate={false}
                onReorder={vi.fn()}
                onEdit={vi.fn()}
                onAddExistingChildPage={vi.fn()}
                onRemove={vi.fn()}
                isRemovePending={false}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: /^History of / }));

        expect(await screen.findByTestId('revision-history-modal')).toBeInTheDocument();
        expect(screen.getByText(/History · menu item Legal/)).toBeInTheDocument();

        await waitFor(() =>
            expect(historyList).toHaveBeenCalledWith('navigation_item', 42, 1, 20),
        );
        expect(await screen.findByText(/Current version 2/)).toBeInTheDocument();
    });
});
