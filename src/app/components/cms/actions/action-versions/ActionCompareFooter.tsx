/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert, Divider, Loader, Stack, Text } from '@mantine/core';
import { useActionCompare } from '../../../../../hooks/useActions';
import { ARMS_HIDDEN_EXPLANATION, describeApiError, isApiErrorCode } from '../../../../../utils/api-error-texts';
import { diffJsonTexts } from '../../../../../utils/json-diff.utils';

interface IActionCompareFooterProps {
    actionId: number;
    fromVersion: number | null;
    toVersion: number | null;
}

/** The server sends a whole part (for example all blocks) as JSON text; we list only the values that differ. */
const MAX_LISTED_VALUES = 30;

function ChangeValues({ before, after }: { before: string | null; after: string | null }) {
    const values = diffJsonTexts(before, after);

    if (values === null) {
        return (
            <Text size="sm">
                {before ?? '—'} → {after ?? '—'}
            </Text>
        );
    }
    if (values.length === 0) {
        return (
            <Text size="sm" c="dimmed">
                The values are the same; only the order or the formatting differs.
            </Text>
        );
    }
    return (
        <Stack gap={2} data-testid="action-compare-values">
            {values.slice(0, MAX_LISTED_VALUES).map((value) => (
                <Text size="xs" ff="monospace" key={value.path} style={{ overflowWrap: 'anywhere' }}>
                    {value.path}: {value.before ?? '—'} → {value.after ?? '—'}
                </Text>
            ))}
            {values.length > MAX_LISTED_VALUES && (
                <Text size="xs" c="dimmed">
                    … and {values.length - MAX_LISTED_VALUES} more changes
                </Text>
            )}
        </Stack>
    );
}

export function ActionCompareFooter({ actionId, fromVersion, toVersion }: IActionCompareFooterProps) {
    const compare = useActionCompare(actionId, fromVersion, toVersion);

    if (fromVersion === null || toVersion === null) {
        return null;
    }

    return (
        <Stack gap="xs" mt="sm" data-testid="action-compare-footer">
            <Divider label={`Version ${fromVersion} → ${toVersion}`} labelPosition="center" />
            {compare.isLoading && <Loader size="sm" aria-label="Loading comparison" />}
            {compare.isError && (
                <Alert
                    color={isApiErrorCode(compare.error, 'arms_hidden', 403) ? 'gray' : 'red'}
                    data-testid="action-compare-error"
                >
                    {isApiErrorCode(compare.error, 'arms_hidden', 403)
                        ? ARMS_HIDDEN_EXPLANATION
                        : describeApiError(compare.error, 'Could not compare these versions.')}
                </Alert>
            )}
            {compare.data && (
                <Stack gap={6}>
                    {compare.data.changes.length === 0 ? (
                        <Text size="sm" c="dimmed">
                            No differences between these versions.
                        </Text>
                    ) : (
                        compare.data.changes.map((change) => (
                            <Stack gap={2} key={`${change.part}-${change.language_id ?? 'x'}-${change.label ?? ''}`}>
                                <Text size="sm" fw={600}>
                                    {change.label ?? change.part}
                                </Text>
                                <ChangeValues before={change.before} after={change.after} />
                            </Stack>
                        ))
                    )}
                </Stack>
            )}
        </Stack>
    );
}