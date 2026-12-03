/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Radio, Stack, Text, List } from '@mantine/core';
import { ModalWrapper } from '../../shared/common/CustomModal/CustomModal';
import type { ITranslationActionWithQueuedJobs, TQueuedJobsChoice } from '../../../../shared';

interface ITranslationQueuedJobsModalProps {
    opened: boolean;
    actions: ITranslationActionWithQueuedJobs[];
    isLoading?: boolean;
    onConfirm: (choice: TQueuedJobsChoice) => void;
    onCancel: () => void;
}

/**
 * When a save lists `actions_with_queued_jobs` (C5): ask keep / cancel / apply the text changes.
 * "Apply the text changes" is preselected (brief decision).
 */
export function TranslationQueuedJobsModal({
    opened,
    actions,
    isLoading = false,
    onConfirm,
    onCancel,
}: ITranslationQueuedJobsModalProps) {
    const [choice, setChoice] = useState<TQueuedJobsChoice>('apply_text');
    const [wasOpened, setWasOpened] = useState(opened);

    if (opened !== wasOpened) {
        setWasOpened(opened);
        if (opened) {
            setChoice('apply_text');
        }
    }

    const totalQueued = actions.reduce((sum, a) => sum + a.queued, 0);

    return (
        <ModalWrapper
            opened={opened}
            onClose={onCancel}
            title="Actions with queued jobs"
            size="md"
            disableScroll
            onSave={() => onConfirm(choice)}
            saveLabel="Save again"
            isLoading={isLoading}
            onCancel={onCancel}
            cancelLabel="Cancel"
        >
            <Stack gap="md" data-testid="translation-queued-jobs-modal">
                <Text size="sm">
                    {totalQueued === 1
                        ? '1 queued job is planned for the actions below. Saving writes a new action version. What should happen to it?'
                        : `${totalQueued} queued jobs are planned for the actions below. Saving writes a new action version. What should happen to them?`}
                </Text>
                <List size="sm" spacing={4}>
                    {actions.map((action) => (
                        <List.Item key={action.action_id}>
                            {action.name} ({action.queued} queued)
                        </List.Item>
                    ))}
                </List>
                <Radio.Group
                    value={choice}
                    onChange={(value) => setChoice(value as TQueuedJobsChoice)}
                    aria-label="What should happen to the queued jobs"
                >
                    <Stack gap="sm">
                        <Radio
                            value="apply_text"
                            label="Apply the text changes"
                            description="The new texts replace the old ones in the queued jobs. Dates, recipients, conditions and arm stay."
                            data-testid="queued-jobs-apply_text"
                        />
                        <Radio
                            value="keep"
                            label="Keep them"
                            description="They run as planned, on the version of the action they were planned with."
                            data-testid="queued-jobs-keep"
                        />
                        <Radio
                            value="cancel"
                            label="Cancel them"
                            description="They are marked deleted and never run."
                            data-testid="queued-jobs-cancel"
                        />
                    </Stack>
                </Radio.Group>
            </Stack>
        </ModalWrapper>
    );
}
