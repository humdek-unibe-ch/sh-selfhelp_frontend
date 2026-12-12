/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { ActionIcon, Tooltip } from '@mantine/core';
import { IconHistory } from '@tabler/icons-react';

interface IHistoryActionIconProps {
    onOpen: () => void;
    /** The row's name, so each History button has its own name ("History of Disclaimer"). */
    itemLabel: string;
}

/**
 * The History button of a list row: opens the revision history of the item (contract C2). Draw it only for a
 * caller who may read the kind; it stands on live and on marked-deleted rows alike.
 */
export function HistoryActionIcon({ onOpen, itemLabel }: IHistoryActionIconProps) {
    return (
        <Tooltip label="History" withArrow>
            <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`History of ${itemLabel}`} onClick={onOpen}>
                <IconHistory size={16} />
            </ActionIcon>
        </Tooltip>
    );
}
