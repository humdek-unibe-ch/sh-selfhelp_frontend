/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo } from 'react';
import {
    Badge,
    Box,
    Group,
    Stack,
    Text,
    Tooltip,
    UnstyledButton,
} from '@mantine/core';
import type { ITranslationEntry, ITranslationSaveResult } from '../../../../shared';
import { fieldLabelFromContext, plainSourceLine } from '../../../../utils/translation-markup';
import type { IDraftTarget } from './TranslationWorkArea';
import classes from './TranslationWorkArea.module.css';

export type TEntryListStatus = 'missing' | 'translated' | 'saved' | 'refused';

function statusOf(
    entry: ITranslationEntry,
    draft: IDraftTarget | undefined,
    result: ITranslationSaveResult | undefined,
): TEntryListStatus {
    if (result?.status === 'refused') {
        return 'refused';
    }
    if (result?.status === 'saved' || result?.status === 'unchanged') {
        return 'saved';
    }
    if (draft?.dirty) {
        return entry.missing && !(draft.value.trim()) ? 'missing' : 'translated';
    }
    return entry.missing ? 'missing' : 'translated';
}

const STATUS_COLOR: Record<TEntryListStatus, string> = {
    missing: 'orange',
    translated: 'teal',
    saved: 'green',
    refused: 'red',
};

const STATUS_LABEL: Record<TEntryListStatus, string> = {
    missing: 'Missing',
    translated: 'Translated',
    saved: 'Saved',
    refused: 'Refused',
};

interface ITranslationEntryListProps {
    entries: ITranslationEntry[];
    selectedUnitId: string | null;
    drafts: Record<string, IDraftTarget>;
    resultsByUnit: Record<string, ITranslationSaveResult>;
    onSelect: (unitId: string) => void;
}

interface IGroup {
    key: string;
    itemLabel: string;
    kind: string;
    entries: ITranslationEntry[];
}

/**
 * Compact left list: grouped by item, status dot, field label, one-line plain source.
 */
export function TranslationEntryList({
    entries,
    selectedUnitId,
    drafts,
    resultsByUnit,
    onSelect,
}: ITranslationEntryListProps) {
    const groups = useMemo(() => {
        const map = new Map<string, IGroup>();
        for (const entry of entries) {
            const key = `${entry.kind}:${entry.item_id}`;
            let group = map.get(key);
            if (!group) {
                group = {
                    key,
                    itemLabel: entry.item_label,
                    kind: entry.kind,
                    entries: [],
                };
                map.set(key, group);
            }
            group.entries.push(entry);
        }
        return [...map.values()];
    }, [entries]);

    return (
        <Box data-testid="translation-entry-list" className={classes.listScroll}>
            <Stack gap={0}>
                {groups.map((group) => (
                    <Box key={group.key} className={classes.group}>
                        <Group gap={6} className={classes.groupHeader} wrap="nowrap">
                            <Text size="sm" fw={600} truncate style={{ flex: 1 }}>
                                {group.itemLabel}
                            </Text>
                            <Badge size="xs" variant="light">
                                {group.kind}
                            </Badge>
                        </Group>
                        {group.entries.map((entry) => {
                            const status = statusOf(
                                entry,
                                drafts[entry.unit_id],
                                resultsByUnit[entry.unit_id],
                            );
                            const selected = entry.unit_id === selectedUnitId;
                            const label = fieldLabelFromContext(entry.context);
                            const plain = plainSourceLine(entry.source, entry.format);
                            return (
                                <UnstyledButton
                                    key={entry.unit_id}
                                    className={classes.row}
                                    data-selected={selected || undefined}
                                    data-testid={`entry-row-${entry.unit_id}`}
                                    onClick={() => onSelect(entry.unit_id)}
                                    aria-current={selected ? 'true' : undefined}
                                >
                                    <Tooltip label={STATUS_LABEL[status]} withArrow>
                                        <span
                                            className={classes.statusDot}
                                            data-color={STATUS_COLOR[status]}
                                            data-testid={`entry-status-${entry.unit_id}`}
                                            aria-label={STATUS_LABEL[status]}
                                        />
                                    </Tooltip>
                                    <Box style={{ flex: 1, minWidth: 0 }}>
                                        <Text size="sm" fw={500} truncate>
                                            {label}
                                        </Text>
                                        <span
                                            className={classes.sourceLine}
                                            data-testid={`entry-source-${entry.unit_id}`}
                                        >
                                            {plain || '—'}
                                        </span>
                                    </Box>
                                </UnstyledButton>
                            );
                        })}
                    </Box>
                ))}
            </Stack>
        </Box>
    );
}
