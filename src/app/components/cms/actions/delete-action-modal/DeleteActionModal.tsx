/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useState } from 'react';
import { Alert, Button, Group, LoadingOverlay, Stack, Text, TextInput } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import { CAN_BE_RESTORED_TEXT } from '../../shared/deleted-items';
import { QueuedJobsDecisionDialog } from '../decisions';
import { useDeleteAction } from '../../../../../hooks/useActions';
import { readActionDecision } from '../../../../../utils/action-decisions';
import type { TActionQueuedJobsDecision } from '../../../../../shared';

interface IDeleteActionModalProps {
    opened: boolean;
    onClose: () => void;
    actionId: number;
    actionName: string;
}

/**
 * Mark an action deleted (C3). Queued jobs make the server ask once; the answer is sent with the
 * same delete. The dialog closes only after the delete succeeded.
 */
export function DeleteActionModal({ opened, onClose, actionId, actionName }: IDeleteActionModalProps) {
    const [confirmName, setConfirmName] = useState('');
    const [queuedOpen, setQueuedOpen] = useState(false);
    const [queuedCount, setQueuedCount] = useState(0);

    const deleteMutation = useDeleteAction();

    const resetAndClose = useCallback(() => {
        setConfirmName('');
        setQueuedOpen(false);
        setQueuedCount(0);
        onClose();
    }, [onClose]);

    const runDelete = useCallback(
        async (queuedJobs?: 'keep' | 'cancel') => {
            try {
                await deleteMutation.mutateAsync({ actionId, queuedJobs });
                resetAndClose();
            } catch (error: unknown) {
                const decision = readActionDecision(error);
                if (decision?.kind === 'queued_jobs') {
                    setQueuedCount(decision.queuedCount);
                    setQueuedOpen(true);
                }
            }
        },
        [actionId, deleteMutation, resetAndClose],
    );

    const handleConfirm = () => {
        if (confirmName === actionName) {
            void runDelete();
        }
    };

    const handleQueuedChoice = (choice: TActionQueuedJobsDecision) => {
        // Deleting accepts only keep or cancel; the dialog never offers the third choice in delete mode.
        if (choice === 'apply_text') {
            return;
        }
        setQueuedOpen(false);
        void runDelete(choice);
    };

    const handleQueuedBack = () => {
        setQueuedOpen(false);
    };

    const isValidName = confirmName === actionName;
    const busy = deleteMutation.isPending;

    return (
        <>
            <ModalWrapper
                opened={opened}
                onClose={resetAndClose}
                title="Delete action"
                size="md"
            >
                <LoadingOverlay visible={busy} />
                <Stack gap="md">
                    <Group gap="xs">
                        <IconAlertTriangle size={20} color="var(--mantine-color-red-6)" aria-hidden />
                        <Text fw={600} c="red">
                            Delete action
                        </Text>
                    </Group>
                    <Alert color="red" variant="light">
                        Deleting marks the action only: it plans nothing any more until it is restored.{' '}
                        {CAN_BE_RESTORED_TEXT}
                    </Alert>
                    <Text size="sm">
                        You are about to delete: <strong>{actionName}</strong>
                    </Text>
                    <Text size="sm" c="dimmed">
                        Type the action name to confirm.
                    </Text>
                    <TextInput
                        label="Confirm action name"
                        placeholder={actionName}
                        value={confirmName}
                        onChange={(e) => setConfirmName(e.currentTarget.value)}
                        error={confirmName && !isValidName ? 'Action name does not match' : null}
                        data-testid="delete-action-confirm-name"
                    />
                    <Group justify="flex-end" gap="sm">
                        <Button variant="outline" onClick={resetAndClose} disabled={busy}>
                            Cancel
                        </Button>
                        <Button
                            color="red"
                            onClick={handleConfirm}
                            disabled={!isValidName || busy}
                            loading={busy}
                            data-testid="delete-action-confirm-button"
                        >
                            Delete action
                        </Button>
                    </Group>
                </Stack>
            </ModalWrapper>

            <QueuedJobsDecisionDialog
                opened={queuedOpen}
                mode="delete"
                queuedCount={queuedCount}
                applyTextPossible={false}
                isLoading={busy}
                onChoose={handleQueuedChoice}
                onCancel={handleQueuedBack}
            />
        </>
    );
}