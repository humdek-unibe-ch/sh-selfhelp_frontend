/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import { Card, Chip, Group, Select, Stack, Text, Title } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import type { TTimelineEventKind } from '../../../../../shared';
import { FilterActions } from '../../../shared/common/FilterControls';
import type { TUserTimelineFilters } from '../../../../../hooks/useUserTimeline';
import { ALL_TIMELINE_KINDS, KIND_FILTER_GROUPS } from './timeline-kind-config';
import { formatDateParam, type ITimelineActionOption } from './timeline-utils';
import classes from './UserTimeline.module.css';

interface IUserTimelineFiltersProps {
    /** Every filter is a filter of the server; the page loads the timeline again when one changes. */
    serverFilters: TUserTimelineFilters;
    onServerFiltersChange: (filters: TUserTimelineFilters) => void;
    actionOptions: ITimelineActionOption[];
    isFetching: boolean;
    onRefresh: () => void;
}

export function UserTimelineFilters({
    serverFilters,
    onServerFiltersChange,
    actionOptions,
    isFetching,
    onRefresh,
}: IUserTimelineFiltersProps) {
    const [dateRange, setDateRange] = useState<[string | null, string | null]>([null, null]);

    const selectedKinds = useMemo(() => new Set(serverFilters.kinds ?? []), [serverFilters.kinds]);

    const toggleKind = (kind: TTimelineEventKind) => {
        const next = new Set(selectedKinds);
        if (next.has(kind)) {
            next.delete(kind);
        } else {
            next.add(kind);
        }
        const kinds = [...next];
        onServerFiltersChange({
            ...serverFilters,
            kinds: kinds.length > 0 ? kinds : undefined,
        });
    };

    const applyDateRange = (range: [string | null, string | null]) => {
        setDateRange(range);
        onServerFiltersChange({
            ...serverFilters,
            from: formatDateParam(range[0]),
            to: formatDateParam(range[1]),
        });
    };

    const applyAction = (value: string | null) => {
        onServerFiltersChange({
            ...serverFilters,
            action_id: value === null || value === '' ? undefined : Number(value),
        });
    };

    const resetFilters = () => {
        setDateRange([null, null]);
        onServerFiltersChange({});
    };

    return (
        <Card withBorder radius="md" p="md" className={classes.filterCard}>
            <Stack gap="md">
                <Title order={4}>Filters</Title>
                <Stack gap="sm" className={classes.filterStack}>
                    {KIND_FILTER_GROUPS.map((group) => (
                        <Stack key={group.title} gap={6}>
                            <Text size="sm" fw={500}>
                                {group.title}
                            </Text>
                            <Group gap="xs" className={classes.kindChipGroup} role="group" aria-label={group.title}>
                                {group.kinds.map((kind) => (
                                    <Chip
                                        key={kind}
                                        checked={selectedKinds.has(kind)}
                                        onChange={() => {
                                            toggleKind(kind);
                                        }}
                                        aria-label={`Filter ${kind.replace(/_/g, ' ')}`}
                                    >
                                        {kind.replace(/_/g, ' ')}
                                    </Chip>
                                ))}
                            </Group>
                        </Stack>
                    ))}
                    <Select
                        label="Action"
                        placeholder="All actions"
                        clearable
                        data={actionOptions}
                        value={serverFilters.action_id !== undefined ? String(serverFilters.action_id) : null}
                        onChange={applyAction}
                        description="Only the jobs and trigger skips of this action."
                    />
                    <DatePickerInput
                        type="range"
                        label="Date range"
                        className={classes.dateRangeInput}
                        value={dateRange}
                        onChange={(value) => {
                            applyDateRange([value[0] ?? null, value[1] ?? null]);
                        }}
                        clearable
                    />
                </Stack>
                <FilterActions
                    onApply={() => undefined}
                    onReset={resetFilters}
                    onRefresh={onRefresh}
                    isFetching={isFetching}
                    isApplyDisabled
                    showReset
                />
                <Text size="xs" c="dimmed">
                    Selected kinds: {selectedKinds.size > 0 ? [...selectedKinds].join(', ') : 'all'} (
                    {ALL_TIMELINE_KINDS.length} kinds available).
                </Text>
            </Stack>
        </Card>
    );
}