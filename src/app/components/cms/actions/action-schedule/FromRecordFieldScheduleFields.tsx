/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert, Grid, NumberInput, Select, Text } from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import type { IActionScheduleTimeConfig } from '../../../../../types/requests/admin/actions.types';

interface IFromRecordFieldScheduleFieldsProps {
    schedule: IActionScheduleTimeConfig;
    onChange: (next: IActionScheduleTimeConfig) => void;
    dateColumnOptions: Array<{ value: string; label: string }>;
    noDateColumns: boolean;
}

type TOffsetUnit = NonNullable<IActionScheduleTimeConfig['offset_unit']>;
type TDirection = NonNullable<IActionScheduleTimeConfig['direction']>;

const OFFSET_UNITS: Array<{ value: TOffsetUnit; label: string }> = [
    { value: 'minutes', label: 'Minutes' },
    { value: 'hours', label: 'Hours' },
    { value: 'days', label: 'Days' },
    { value: 'weeks', label: 'Weeks' },
];

const DIRECTIONS: Array<{ value: TDirection; label: string }> = [
    { value: 'before', label: 'Before' },
    { value: 'after', label: 'After' },
];

/** The unit the person picked, or the default when the select was cleared. */
function toOffsetUnit(value: string | null): TOffsetUnit {
    return OFFSET_UNITS.find((unit) => unit.value === value)?.value ?? 'days';
}

/** The direction the person picked, or the default when the select was cleared. */
function toDirection(value: string | null): TDirection {
    return DIRECTIONS.find((direction) => direction.value === value)?.value ?? 'after';
}

export function FromRecordFieldScheduleFields({
    schedule,
    onChange,
    dateColumnOptions,
    noDateColumns,
}: IFromRecordFieldScheduleFieldsProps) {
    if (noDateColumns) {
        return (
            <Alert color="yellow" variant="light">
                This table has no date columns to schedule from. Add a date field to the form or choose another schedule
                type.
            </Alert>
        );
    }

    return (
        <Grid data-testid="from-record-field-schedule">
            <Grid.Col span={4}>
                <Select
                    label="Date field of the record"
                    data={dateColumnOptions}
                    value={schedule.field_key || null}
                    onChange={(v) => onChange({ ...schedule, field_key: v || undefined })}
                    searchable
                    required
                    size="sm"
                />
            </Grid.Col>
            <Grid.Col span={2}>
                <NumberInput
                    label="Offset"
                    min={0}
                    value={schedule.offset_amount ?? 0}
                    onChange={(v) => onChange({ ...schedule, offset_amount: Number(v) || 0 })}
                    size="sm"
                />
            </Grid.Col>
            <Grid.Col span={2}>
                <Select
                    label="Unit"
                    data={OFFSET_UNITS}
                    value={schedule.offset_unit || 'days'}
                    onChange={(v) => onChange({ ...schedule, offset_unit: toOffsetUnit(v) })}
                    size="sm"
                />
            </Grid.Col>
            <Grid.Col span={2}>
                <Select
                    label="Before or after"
                    data={DIRECTIONS}
                    value={schedule.direction || 'after'}
                    onChange={(v) => onChange({ ...schedule, direction: toDirection(v) })}
                    size="sm"
                />
            </Grid.Col>
            <Grid.Col span={2}>
                <TimeInput
                    label="at (optional)"
                    description={<Text span size="xs">Recipient timezone</Text>}
                    value={schedule.at_time || ''}
                    onChange={(e) =>
                        onChange({
                            ...schedule,
                            at_time: (e.currentTarget as HTMLInputElement).value || undefined,
                        })
                    }
                    withSeconds={false}
                    size="sm"
                />
            </Grid.Col>
        </Grid>
    );
}