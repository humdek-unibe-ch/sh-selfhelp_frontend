/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Badge } from '@mantine/core';
import type { TSystemTextSource } from '../../../../shared';

/** The words of a source: where the text a visitor sees in this language comes from. */
export function systemTextSourceLabel(source: TSystemTextSource, defaultLanguageName: string): string {
    switch (source) {
        case 'override':
            return 'Changed';
        case 'shipped':
            return 'Built-in';
        case 'inherited_override':
            return `Inherited from ${defaultLanguageName} (changed)`;
        case 'inherited_shipped':
            return `Inherited from ${defaultLanguageName}`;
        case 'english':
        default:
            return 'Built-in English';
    }
}

const SOURCE_COLORS: Record<TSystemTextSource, string> = {
    override: 'blue',
    shipped: 'gray',
    inherited_override: 'violet',
    inherited_shipped: 'gray',
    english: 'orange',
};

/** Where the shown text of a system text comes from in one language; "Not saved" while the editor holds a change. */
export function SystemTextSourceBadge({
    source,
    defaultLanguageName,
    unsaved = false,
}: {
    source: TSystemTextSource | null;
    defaultLanguageName: string;
    unsaved?: boolean;
}) {
    if (unsaved) {
        return (
            <Badge size="xs" color="yellow" variant="light" data-testid="system-text-source">
                Not saved
            </Badge>
        );
    }
    if (source === null) {
        return null;
    }
    return (
        <Badge size="xs" color={SOURCE_COLORS[source]} variant="light" data-testid="system-text-source">
            {systemTextSourceLabel(source, defaultLanguageName)}
        </Badge>
    );
}
