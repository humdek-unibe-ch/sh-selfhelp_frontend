/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert, List, Stack, Text } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';

interface IArmLockDialogProps {
    opened: boolean;
    /** `data.assigned_count` of `409 randomization_locked`. */
    assignedCount: number;
    isLoading?: boolean;
    /** Resend the save with `randomization_change: "confirm"`. */
    onConfirm: () => void;
    onCancel: () => void;
}

/**
 * The question of `409 randomization_locked` (contract C5, C10): real participants were already
 * assigned to the arms of a randomized action, and the change would alter how the next ones are
 * drawn. It is asked before the queued-jobs question, because it decides whether the version is
 * written at all. "Confirm" does not move anyone.
 */
export function ArmLockDialog({ opened, assignedCount, isLoading = false, onConfirm, onCancel }: IArmLockDialogProps) {
    const participants = assignedCount === 1 ? '1 participant has' : `${assignedCount} participants have`;
    return (
        <ModalWrapper
            opened={opened}
            onClose={onCancel}
            title="Participants were already assigned"
            size="md"
            disableScroll
            onSave={onConfirm}
            saveLabel="Confirm the change"
            isLoading={isLoading}
            onCancel={onCancel}
            cancelLabel="Back"
        >
            <Stack gap="md" data-testid="arm-lock-dialog">
                <Text size="sm">
                    {participants} already been assigned to the arms of this randomized action. The change alters how the
                    allocation is drawn (blocks, random elements, even presentation or the mode).
                </Text>
                <List size="sm" spacing={4}>
                    <List.Item>Confirming moves nobody: every assignment stays exactly as it is.</List.Item>
                    <List.Item>Participants drawn from now on follow the new allocation.</List.Item>
                    <List.Item>
                        The new version is labelled &ldquo;Allocation change confirmed ({assignedCount} assigned)&rdquo; in the history.
                    </List.Item>
                    <List.Item>Test participants never lock an action.</List.Item>
                </List>
                <Alert color="yellow" variant="light" p="xs">
                    Nothing has been written yet. Go back to keep the allocation as it is.
                </Alert>
            </Stack>
        </ModalWrapper>
    );
}
