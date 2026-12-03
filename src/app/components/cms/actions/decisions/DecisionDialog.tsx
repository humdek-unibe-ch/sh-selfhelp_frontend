/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState, type ReactNode } from 'react';
import { Alert, Radio, Stack, Text } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';

export interface IDecisionOption<TChoice extends string> {
    value: TChoice;
    label: string;
    description: string;
    /** Why the option cannot be chosen now; the option is shown disabled with this sentence under it. */
    disabledReason?: string;
}

interface IDecisionDialogProps<TChoice extends string> {
    opened: boolean;
    title: string;
    /** What the server asked, in one or two sentences, with the counts. */
    intro: ReactNode;
    options: readonly IDecisionOption<TChoice>[];
    /** The primary button: "Save", "Delete", "Resume". */
    confirmLabel: string;
    isLoading?: boolean;
    onConfirm: (choice: TChoice) => void;
    onCancel: () => void;
}

/**
 * A question the server asked before it writes (contract C5): the person must choose; nothing is
 * preselected, so a click on the primary button is always a decision. Closing the dialog sends
 * nothing and keeps the caller's edit open.
 */
export function DecisionDialog<TChoice extends string>({
    opened,
    title,
    intro,
    options,
    confirmLabel,
    isLoading = false,
    onConfirm,
    onCancel,
}: IDecisionDialogProps<TChoice>) {
    const [choice, setChoice] = useState<TChoice | null>(null);
    const [wasOpened, setWasOpened] = useState(opened);

    // A dialog that was closed starts empty the next time: nothing is ever preselected. The state
    // is adjusted while rendering (not in an effect) so the stale choice is never painted.
    if (opened !== wasOpened) {
        setWasOpened(opened);
        if (!opened) {
            setChoice(null);
        }
    }

    return (
        <ModalWrapper
            opened={opened}
            onClose={onCancel}
            title={title}
            size="md"
            disableScroll
            onSave={() => choice !== null && onConfirm(choice)}
            saveLabel={confirmLabel}
            disabled={choice === null}
            isLoading={isLoading}
            onCancel={onCancel}
            cancelLabel="Back"
        >
            <Stack gap="md" data-testid="decision-dialog">
                <Text size="sm">{intro}</Text>
                <Radio.Group value={choice} onChange={(value) => setChoice(value as TChoice)} aria-label={title}>
                    <Stack gap="sm">
                        {options.map((option) => (
                            <Radio
                                key={option.value}
                                value={option.value}
                                label={option.label}
                                description={option.disabledReason ?? option.description}
                                disabled={option.disabledReason !== undefined}
                                data-testid={`decision-${option.value}`}
                            />
                        ))}
                    </Stack>
                </Radio.Group>
                {/* Keeps its space after a choice, so the buttons do not move under the pointer. */}
                <Alert color="gray" variant="light" p="xs" style={{ visibility: choice === null ? 'visible' : 'hidden' }}>
                    Choose one to continue. Nothing has been written yet.
                </Alert>
            </Stack>
        </ModalWrapper>
    );
}
