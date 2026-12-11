/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert, Code, List, Stack, Text } from '@mantine/core';
import type { IBundleProblem } from '../../../../../shared';

interface IBundleProblemListProps {
    errors: readonly IBundleProblem[];
    warnings?: readonly IBundleProblem[];
}

function ProblemItems({ problems }: { problems: readonly IBundleProblem[] }) {
    return (
        <List size="sm" spacing={2}>
            {problems.map((problem, index) => (
                <List.Item key={`${problem.path}-${index}`}>
                    {problem.path !== '' ? <Code mr={6}>{problem.path}</Code> : null}
                    {problem.message}
                </List.Item>
            ))}
        </List>
    );
}

/**
 * The problems of a bundle import: every error that refused it (nothing was written) with its place in the bundle, and
 * the warnings that alone would not refuse it.
 */
export function BundleProblemList({ errors, warnings = [] }: IBundleProblemListProps) {
    if (errors.length === 0 && warnings.length === 0) return null;
    return (
        <Stack gap="xs" data-testid="bundle-problems">
            {errors.length > 0 ? (
                <Alert color="red" role="alert" title={`The import was refused: ${errors.length} problem${errors.length === 1 ? '' : 's'}, nothing was written`}>
                    <ProblemItems problems={errors} />
                </Alert>
            ) : null}
            {warnings.length > 0 ? (
                <Alert color="yellow" title={`${warnings.length} warning${warnings.length === 1 ? '' : 's'}`}>
                    <Stack gap={4}>
                        <ProblemItems problems={warnings} />
                        {errors.length === 0 ? <Text size="xs" c="dimmed">Everything else was imported.</Text> : null}
                    </Stack>
                </Alert>
            ) : null}
        </Stack>
    );
}
