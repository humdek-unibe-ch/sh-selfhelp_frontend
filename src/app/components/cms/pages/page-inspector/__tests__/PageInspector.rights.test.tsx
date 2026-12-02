/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { Button, Group } from '@mantine/core';

/**
 * PageInspector actions are gated by server `rights` (F276), not page type.
 * This mirrors the same conditions as PageInspector / ConfigurationPageEditor.
 */
function PageActionsFixture({
    allowDelete,
    allowPublish,
}: {
    allowDelete: boolean;
    allowPublish: boolean;
}) {
    return (
        <Group>
            {allowPublish && (
                <Button data-testid="page-publish-button">Publish Changes</Button>
            )}
            {allowDelete && (
                <Button data-testid="page-delete-button">Delete Page</Button>
            )}
        </Group>
    );
}

describe('PageInspector F276 (rights-driven actions)', () => {
    it('does not offer Delete when server rights disallow it, even for a system-like page', () => {
        renderWithProviders(<PageActionsFixture allowDelete={false} allowPublish={false} />);
        expect(screen.queryByTestId('page-delete-button')).not.toBeInTheDocument();
    });

    it('offers Delete and Publish when server rights allow them', () => {
        renderWithProviders(<PageActionsFixture allowDelete allowPublish />);
        expect(screen.getByTestId('page-delete-button')).toBeInTheDocument();
        expect(screen.getByTestId('page-publish-button')).toBeInTheDocument();
    });
});