/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Badge, Tooltip } from '@mantine/core';
import { formatAdminDateTimeFull } from '../../../../../utils/date-time.utils';

interface IDeletedBadgeProps {
    /** When the item was marked deleted (ISO 8601); shown in the tooltip. */
    deletedAt?: string | null;
}

/** "Deleted" marker of a row that the list included because "Show deleted" is on (contract C3). */
export function DeletedBadge({ deletedAt }: IDeletedBadgeProps) {
    const badge = (
        <Badge size="sm" variant="light" color="gray" radius="sm" data-testid="deleted-badge">
            Deleted
        </Badge>
    );
    if (!deletedAt) {
        return badge;
    }
    const when = formatAdminDateTimeFull(deletedAt);
    return when === null ? (
        badge
    ) : (
        <Tooltip label={`Marked deleted on ${when}`} withArrow>
            {badge}
        </Tooltip>
    );
}
