/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Group, Text } from '@mantine/core';
import { IconClock } from '@tabler/icons-react';
import { formatClockOffset, useMoveTestClock } from '../../../../../hooks/useUserTimeline';
import classes from './UserTimeline.module.css';

interface ITestClockPanelProps {
    userId: number;
    offsetSeconds: number;
}

export function TestClockPanel({ userId, offsetSeconds }: ITestClockPanelProps) {
    const moveClock = useMoveTestClock(userId);

    return (
        <Group gap="xs" wrap="wrap" align="center" className={classes.testClockPanel}>
            <Group gap="sm" wrap="wrap" align="center">
                <Group gap={6}>
                    <IconClock size={18} aria-hidden />
                    <Text size="sm">
                        Test clock: <strong>{formatClockOffset(offsetSeconds)}</strong> ahead
                    </Text>
                </Group>
                <Button
                    size="xs"
                    variant="light"
                    loading={moveClock.isPending}
                    onClick={() => {
                        void moveClock.mutateAsync({ advance: '1d' });
                    }}
                >
                    Skip 1 day
                </Button>
                <Button
                    size="xs"
                    variant="light"
                    loading={moveClock.isPending}
                    onClick={() => {
                        void moveClock.mutateAsync({ advance: '1w' });
                    }}
                >
                    Skip 1 week
                </Button>
                <Button
                    size="xs"
                    variant="default"
                    loading={moveClock.isPending}
                    onClick={() => {
                        void moveClock.mutateAsync({ reset: true });
                    }}
                >
                    Reset clock
                </Button>
            </Group>
        </Group>
    );
}