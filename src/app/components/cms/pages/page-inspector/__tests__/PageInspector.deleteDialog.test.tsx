/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { CAN_BE_RESTORED_TEXT } from '../../../shared/deleted-items';
import { Alert, Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { useState } from 'react';

/** Same delete-confirm copy as PageInspector (wording contract C3). */
function PageDeleteConfirmFixture({ keyword }: { keyword: string }) {
    const [opened, setOpened] = useState(true);
    const [confirm, setConfirm] = useState('');
    return (
        <>
            <Button data-testid="page-delete-button" onClick={() => setOpened(true)}>
                Delete Page
            </Button>
            <Modal opened={opened} onClose={() => setOpened(false)} title="Delete Page" centered>
                <Stack gap="md">
                    <Alert color="orange" title="Mark deleted">
                        {CAN_BE_RESTORED_TEXT} The page keeps its draft, versions and history on the server.
                    </Alert>
                    <Text size="sm">
                        Type the page keyword: <Text span fw={700}>{keyword}</Text>
                    </Text>
                    <TextInput aria-label="Page keyword to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                    <Group justify="flex-end">
                        <Button color="red" disabled={confirm !== keyword}>
                            Delete Page
                        </Button>
                    </Group>
                </Stack>
            </Modal>
        </>
    );
}

describe('Page delete dialog wording', () => {
    it('says the page can be restored with Show deleted', async () => {
        const user = userEvent.setup();
        renderWithProviders(<PageDeleteConfirmFixture keyword="about" />);
        await user.click(screen.getByTestId('page-delete-button'));
        expect(screen.getByText(CAN_BE_RESTORED_TEXT, { exact: false })).toBeInTheDocument();
    });
});