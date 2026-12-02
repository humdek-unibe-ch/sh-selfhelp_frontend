/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Card, Code, CopyButton, Group, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconCopy } from '@tabler/icons-react';

interface IRandomizationSummaryBlockProps {
    randomizationSummary: string;
    randomSeed?: string | null;
}

function copyWithToast(text: string): void {
    void navigator.clipboard.writeText(text).then(() => {
        notifications.show({
            message: 'Copied',
            color: 'green',
            icon: <IconCheck size={16} />,
        });
    });
}

export function RandomizationSummaryBlock({ randomizationSummary, randomSeed }: IRandomizationSummaryBlockProps) {
    return (
        <Card withBorder data-testid="randomization-summary-block">
            <Stack gap="sm">
                <Group justify="space-between">
                    <Text fw={600} size="sm">
                        Randomization summary
                    </Text>
                    <CopyButton value={randomizationSummary}>
                        {({ copied, copy }) => (
                            <Button
                                size="xs"
                                variant="light"
                                leftSection={<IconCopy size={14} />}
                                onClick={() => {
                                    copy();
                                    copyWithToast(randomizationSummary);
                                }}
                            >
                                {copied ? 'Copied' : 'Copy summary'}
                            </Button>
                        )}
                    </CopyButton>
                </Group>
                <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                    {randomizationSummary}
                </Text>
                {randomSeed ? (
                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500}>
                            Random seed:
                        </Text>
                        <Code>{randomSeed}</Code>
                        <Button
                            size="xs"
                            variant="subtle"
                            aria-label="Copy random seed"
                            onClick={() => copyWithToast(randomSeed)}
                        >
                            Copy seed
                        </Button>
                    </Group>
                ) : null}
            </Stack>
        </Card>
    );
}