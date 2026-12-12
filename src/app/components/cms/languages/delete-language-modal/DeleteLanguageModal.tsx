/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState } from 'react';
import {
    Modal,
    Stack,
    TextInput,
    Button,
    Group,
    Text,
    Alert,
    LoadingOverlay,
} from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';

interface IDeleteLanguageModalProps {
    opened: boolean;
    onClose: () => void;
    onConfirm: () => void;
    languageName: string;
    languageLocale: string;
    isLoading?: boolean;
    /** Server refusal text (e.g. `409 language_is_default`). */
    serverError?: string | null;
}

export function DeleteLanguageModal({
    opened,
    onClose,
    onConfirm,
    languageName,
    languageLocale,
    isLoading = false,
    serverError = null,
}: IDeleteLanguageModalProps) {
    const [confirmText, setConfirmText] = useState('');

    const handleClose = () => {
        setConfirmText('');
        onClose();
    };

    const handleConfirm = () => {
        if (confirmText === languageName) {
            onConfirm();
            setConfirmText('');
        }
    };

    const isValidConfirmation = confirmText === languageName;

    return (
        <Modal
            opened={opened}
            onClose={handleClose}
            title={
                <Group gap="xs">
                    <IconAlertTriangle size={20} color="red" />
                    <Text size="lg" fw={600} c="red">
                        Delete language
                    </Text>
                </Group>
            }
            centered
            size="md"
        >
            <LoadingOverlay visible={isLoading} />

            <Stack gap="md">
                {serverError && (
                    <Alert color="red" variant="light">
                        <Text size="sm">{serverError}</Text>
                    </Alert>
                )}

                <Text size="sm">
                    {languageName} ({languageLocale}) is hidden from every list and picker. Its texts and answers are kept, and users who chose it see the default language. You can restore it later.
                </Text>

                <div>
                    <Text size="sm" c="dimmed">
                        To confirm, type the language name below:
                    </Text>
                </div>

                <TextInput
                    label="Confirm Language Name"
                    placeholder={languageName}
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.currentTarget.value)}
                    error={confirmText && !isValidConfirmation ? 'Language name does not match' : null}
                />

                <Group justify="flex-end" gap="sm">
                    <Button variant="outline" onClick={handleClose} disabled={isLoading}>
                        Cancel
                    </Button>
                    <Button
                        color="red"
                        onClick={handleConfirm}
                        disabled={!isValidConfirmation || isLoading}
                        loading={isLoading}
                    >
                        Delete language
                    </Button>
                </Group>
            </Stack>
        </Modal>
    );
}
