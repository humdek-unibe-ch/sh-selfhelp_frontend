/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Alert, Badge, Box, Group, Paper, Stack, Text } from '@mantine/core';
import type { ITriggerOutcome, ITriggerOutcomeBlock, ITriggerOutcomeJob } from '../../../../../shared';
import { ARMS_HIDDEN_EXPLANATION, ARMS_HIDDEN_TEXT } from '../../../../../utils/api-error-texts';
import { describeOutcomeReason } from '../../../../../utils/outcome-reasons';

export interface IActionOutcomeTreeProps {
    /** What a trigger did, or what a dry run says it would do (`ITriggerOutcome`, contract C5). */
    outcome: ITriggerOutcome;
    /**
     * True when the action is randomized and the caller may not see arms: the server then sends only
     * `planned` and the action-level `reason`, and the tree says that the rest is hidden instead of
     * showing "no blocks". The client flag only decides the wording; the server decides what is sent.
     */
    blinded?: boolean;
}

/** One value of an input the server judged a condition on, as text. */
function formatValue(value: unknown): string {
    if (value === null || value === undefined || value === '') {
        return 'empty';
    }
    if (typeof value === 'string') {
        return value;
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
        return String(value);
    }
    return JSON.stringify(value);
}

function KeyValueList({ values, label, testId }: { values: Record<string, unknown>; label: string; testId?: string }) {
    const entries = Object.entries(values);
    if (entries.length === 0) {
        return null;
    }
    return (
        <Box data-testid={testId} aria-label={label}>
            <Text size="xs" c="dimmed">
                {label}
            </Text>
            <Box component="ul" m={0} pl="md">
                {entries.map(([key, value]) => (
                    <li key={key}>
                        <Text size="xs" component="span">
                            <Text size="xs" component="span" fw={600}>
                                {key}
                            </Text>
                            {': '}
                            {formatValue(value)}
                        </Text>
                    </li>
                ))}
            </Box>
        </Box>
    );
}

function Reason({ reason, testId }: { reason: string | undefined; testId: string }) {
    if (reason === undefined || reason === '') {
        return null;
    }
    return (
        <Text size="sm" data-testid={testId}>
            {describeOutcomeReason(reason)}
        </Text>
    );
}

function OutcomeJob({ job, blockIndex }: { job: ITriggerOutcomeJob; blockIndex: number }) {
    const plannedCount = job.job_ids.length;
    // A dry run writes nothing, so it has no job ids; it names the rows it would plan in `preview`.
    const previewCount = job.preview?.length ?? 0;
    const planned = plannedCount > 0;
    const wouldPlan = !planned && previewCount > 0;
    const badgeText = planned ? `Planned (${plannedCount})` : wouldPlan ? `Would plan (${previewCount})` : 'Planned nothing';
    return (
        <Paper withBorder p="xs" radius="sm" data-testid={`outcome-job-${blockIndex}-${job.index}`}>
            <Stack gap={4}>
                <Group gap="xs">
                    <Text size="sm" fw={600}>
                        Job {job.index + 1}
                    </Text>
                    <Badge size="sm" color={planned || wouldPlan ? 'green' : 'gray'} variant="light" data-testid={`outcome-job-badge-${blockIndex}-${job.index}`}>
                        {badgeText}
                    </Badge>
                    <Text size="xs" c="dimmed">
                        {job.recipient_user_id === null ? 'No recipient' : `To user ${job.recipient_user_id}`}
                        {planned ? ` · job ${job.job_ids.join(', ')}` : ''}
                    </Text>
                </Group>
                <Reason reason={job.reason} testId={`outcome-job-reason-${blockIndex}-${job.index}`} />
                {job.inputs && <KeyValueList values={job.inputs} label="Judged on" />}
                {job.preview?.map((row, rowIndex) => (
                    <Box key={rowIndex} data-testid={`outcome-preview-${blockIndex}-${job.index}-${rowIndex}`}>
                        <KeyValueList values={row} label={rowIndex === 0 ? 'What would be sent' : 'Then'} />
                    </Box>
                ))}
                {job.reminders?.map((reminder) => (
                    <Group key={reminder.index} gap="xs" data-testid={`outcome-reminder-${blockIndex}-${job.index}-${reminder.index}`}>
                        <Badge size="xs" color="gray" variant="outline">
                            Reminder {reminder.index + 1}
                        </Badge>
                        <Text size="xs">{describeOutcomeReason(reminder.reason)}</Text>
                        {reminder.inputs && <KeyValueList values={reminder.inputs} label="Judged on" />}
                    </Group>
                ))}
            </Stack>
        </Paper>
    );
}

function OutcomeBlock({ block }: { block: ITriggerOutcomeBlock }) {
    return (
        <Paper withBorder p="sm" radius="sm" data-testid={`outcome-block-${block.index}`}>
            <Stack gap="xs">
                <Group gap="xs">
                    <Text size="sm" fw={600}>
                        Block {block.index + 1}
                    </Text>
                    <Badge
                        size="sm"
                        color={block.picked ? 'green' : 'gray'}
                        variant={block.picked ? 'filled' : 'light'}
                        data-testid={`outcome-block-picked-${block.index}`}
                    >
                        {block.picked ? 'Picked' : 'Not picked'}
                    </Badge>
                </Group>
                <Reason reason={block.reason} testId={`outcome-block-reason-${block.index}`} />
                {block.inputs && <KeyValueList values={block.inputs} label="Judged on" />}
                {block.jobs?.map((job) => <OutcomeJob key={job.index} job={job} blockIndex={block.index} />)}
            </Stack>
        </Paper>
    );
}

/**
 * The outcome tree of one trigger: planned or not and why, the arm, then block by block, job by job
 * and reminder by reminder what was picked, which values decided it and what would be sent. Used by
 * the dry run (nothing is written) and by the trigger log (what happened).
 */
export function ActionOutcomeTree({ outcome, blinded = false }: IActionOutcomeTreeProps): ReactNode {
    const hiddenBlocks = blinded && outcome.planned && outcome.blocks.length === 0;
    return (
        <Stack gap="sm" data-testid="outcome-tree">
            <Group gap="xs">
                <Badge
                    size="lg"
                    color={outcome.planned ? 'green' : 'gray'}
                    variant={outcome.planned ? 'filled' : 'light'}
                    data-testid="outcome-planned"
                >
                    {outcome.planned ? 'Planned' : 'Planned nothing'}
                </Badge>
                {outcome.arm && outcome.arm.length > 0 && (
                    <Badge size="lg" color="violet" variant="light" data-testid="outcome-arm">
                        Arm: {outcome.arm.join(', ')}
                    </Badge>
                )}
                {blinded && (
                    <Badge size="lg" color="gray" variant="outline" data-testid="outcome-arm-hidden">
                        Arm: {ARMS_HIDDEN_TEXT}
                    </Badge>
                )}
            </Group>
            <Reason reason={outcome.reason} testId="outcome-reason" />
            {outcome.inputs && <KeyValueList values={outcome.inputs} label="Judged on" />}
            {hiddenBlocks && (
                <Alert color="gray" title={ARMS_HIDDEN_TEXT} data-testid="outcome-hidden-note">
                    {ARMS_HIDDEN_EXPLANATION}
                </Alert>
            )}
            {outcome.blocks.map((block) => (
                <OutcomeBlock key={block.index} block={block} />
            ))}
        </Stack>
    );
}
