/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { ActionIcon, Tooltip } from '@mantine/core';
import { IconArrowBackUp } from '@tabler/icons-react';

interface IRestoreActionIconProps {
    /** What is restored, lower case: "group", "page". Used in the label read by screen readers. */
    itemLabel: string;
    onRestore: () => void;
    loading?: boolean;
    disabled?: boolean;
}

/**
 * The Restore button of a marked-deleted row (contract C3). It stands where the edit and delete
 * icons stand for a live row; draw it only when the caller holds the delete right of the kind and
 * the server's per-item `can_delete` flag.
 */
export function RestoreActionIcon({ itemLabel, onRestore, loading = false, disabled = false }: IRestoreActionIconProps) {
    const label = `Restore ${itemLabel}`;
    return (
        <Tooltip label={label} withArrow>
            <ActionIcon
                variant="subtle"
                color="green"
                size="sm"
                aria-label={label}
                loading={loading}
                disabled={disabled}
                onClick={onRestore}
                data-testid="restore-button"
            >
                <IconArrowBackUp size={16} />
            </ActionIcon>
        </Tooltip>
    );
}
