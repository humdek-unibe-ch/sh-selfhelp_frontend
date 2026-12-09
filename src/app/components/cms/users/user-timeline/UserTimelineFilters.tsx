/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Group, Paper, Select, Stack } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { FilterActions } from '../../../shared/common/FilterControls';
import { TIMELINE_VIEWS, type TTimelineView } from './timeline-kind-config';
import type { ITimelineActionOption } from './timeline-utils';
import classes from './UserTimeline.module.css';

export interface ITimelineFilterState {
    view: TTimelineView;
    actionId: number | null;
    from: string | null;
    to: string | null;
}

interface IUserTimelineFiltersProps {
    /** The filters the history shows now. */
    filters: ITimelineFilterState;
    onApply: (filters: ITimelineFilterState) => void;
    onReset: () => void;
    actionOptions: ITimelineActionOption[];
    /** Reloads the timeline; return its promise so Refresh can show a spinner. */
    onRefresh: () => unknown;
}

const TYPE_OPTIONS = TIMELINE_VIEWS.filter((view) => view.value !== 'all').map((view) => ({
    value: view.value,
    label: view.label,
}));

function sameFilters(a: ITimelineFilterState, b: ITimelineFilterState): boolean {
    return a.view === b.view && a.actionId === b.actionId && a.from === b.from && a.to === b.to;
}

/** The shared filter card: changes wait until Apply Filters, as on the other admin lists. */
export function UserTimelineFilters({
    filters,
    onApply,
    onReset,
    actionOptions,
    onRefresh,
}: IUserTimelineFiltersProps) {
    const [draft, setDraft] = useState<ITimelineFilterState>(filters);
    // Follow the applied filters when they change from outside (URL, reset, "Show everything").
    const [applied, setApplied] = useState(filters);
    if (!sameFilters(applied, filters)) {
        setApplied(filters);
        setDraft(filters);
    }

    const update = (change: Partial<ITimelineFilterState>) => {
        setDraft((current) => ({ ...current, ...change }));
    };

    return (
        <Paper p="md" withBorder>
            <Stack gap="md">
                <Group gap="md" wrap="nowrap" className={classes.filterRow}>
                    <Select
                        label="Type"
                        placeholder="All types"
                        data={TYPE_OPTIONS}
                        value={draft.view === 'all' ? null : draft.view}
                        onChange={(value) => {
                            update({ view: (value as TTimelineView | null) ?? 'all' });
                        }}
                        clearable
                        className={classes.filterField}
                    />
                    <Select
                        label="Action"
                        placeholder="All actions"
                        searchable
                        clearable
                        data={actionOptions}
                        value={draft.actionId !== null ? String(draft.actionId) : null}
                        onChange={(value) => {
                            update({ actionId: value === null || value === '' ? null : Number(value) });
                        }}
                        className={classes.filterField}
                    />
                    <DateInput
                        label="Date From"
                        placeholder="Date From"
                        value={draft.from}
                        onChange={(value) => {
                            update({ from: value ?? null });
                        }}
                        clearable
                        className={classes.filterField}
                    />
                    <DateInput
                        label="Date To"
                        placeholder="Date To"
                        value={draft.to}
                        onChange={(value) => {
                            update({ to: value ?? null });
                        }}
                        clearable
                        className={classes.filterField}
                    />
                </Group>
                <FilterActions
                    onApply={() => {
                        onApply(draft);
                    }}
                    onReset={onReset}
                    onRefresh={onRefresh}
                    isApplyDisabled={sameFilters(draft, filters)}
                />
            </Stack>
        </Paper>
    );
}
