/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Grid, MultiSelect, NumberInput, Select, Stack, Text } from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import type { IActionTriggerConfig } from '../../../../../shared';
import { useLookupsByType } from '../../../../../hooks/useLookups';
import { WEEKDAYS } from '../../../../../constants/lookups.constants';
import {
    isRecordTriggerCode,
    resolveTriggerCode,
    TRIGGER_OPTIONAL_GROUPS,
    TRIGGER_REQUIRES_GROUPS,
} from './trigger-utils';

interface IActionTriggerFieldsProps {
    triggerId: string;
    triggerLookups: Array<{ id: number; lookupCode?: string; lookupValue?: string }>;
    dataTableId: string;
    dataTableOptions: Array<{ value: string; label: string }>;
    triggerConfig: IActionTriggerConfig;
    onDataTableChange: (value: string) => void;
    onTriggerConfigChange: (next: IActionTriggerConfig) => void;
    groupOptions: Array<{ value: string; label: string }>;
}

export function ActionTriggerFields({
    triggerId,
    triggerLookups,
    dataTableId,
    dataTableOptions,
    triggerConfig,
    onDataTableChange,
    onTriggerConfigChange,
    groupOptions,
}: IActionTriggerFieldsProps) {
    const weekdays = useLookupsByType(WEEKDAYS);
    const weekdayData = weekdays.map((l) => ({ value: l.lookupCode, label: l.lookupValue }));
    const code = resolveTriggerCode(triggerId, triggerLookups);
    const groupIds = (triggerConfig.group_ids ?? []).map(String);
    const showGroups =
        code &&
        ([...TRIGGER_REQUIRES_GROUPS, ...TRIGGER_OPTIONAL_GROUPS] as readonly string[]).includes(code);

    if (isRecordTriggerCode(code)) {
        return (
            <Select
                label="Data table"
                data={dataTableOptions}
                // null, not '': a searchable Select keeps showing its last label for a value no option has (F391).
                value={dataTableId || null}
                onChange={(v) => onDataTableChange(v || '')}
                placeholder="Select data table"
                searchable
                required
                size="sm"
            />
        );
    }

    return (
        <Stack gap="sm">
            {code === 'user_inactive' && (
                <NumberInput
                    label="Inactive days"
                    description="Number of days without activity before this action runs"
                    min={1}
                    required
                    value={triggerConfig.inactive_days ?? ''}
                    onChange={(v) =>
                        onTriggerConfigChange({
                            ...triggerConfig,
                            inactive_days: typeof v === 'number' ? v : Number(v) || undefined,
                        })
                    }
                    size="sm"
                />
            )}
            {code === 'time' && (
                <Grid>
                    <Grid.Col span={6}>
                        <TimeInput
                            label="Time of day"
                            description="HH:MM in the site timezone"
                            required
                            value={triggerConfig.time?.at || ''}
                            onChange={(e) =>
                                onTriggerConfigChange({
                                    ...triggerConfig,
                                    time: {
                                        ...(triggerConfig.time ?? { at: '' }),
                                        at: (e.currentTarget as HTMLInputElement).value || '',
                                    },
                                })
                            }
                            withSeconds={false}
                            size="sm"
                        />
                    </Grid.Col>
                    <Grid.Col span={6}>
                        <MultiSelect
                            label="Weekdays"
                            description="Leave empty to run every day"
                            data={weekdayData}
                            value={(triggerConfig.time?.days_of_week ?? []).map(String)}
                            onChange={(v) =>
                                onTriggerConfigChange({
                                    ...triggerConfig,
                                    time: {
                                        at: triggerConfig.time?.at ?? '',
                                        days_of_week: v as NonNullable<IActionTriggerConfig['time']>['days_of_week'],
                                    },
                                })
                            }
                            searchable
                            clearable
                            size="sm"
                        />
                    </Grid.Col>
                </Grid>
            )}
            {showGroups && (
                <MultiSelect
                    label={code && (TRIGGER_REQUIRES_GROUPS as readonly string[]).includes(code) ? 'Groups' : 'Groups (optional)'}
                    data={groupOptions}
                    value={groupIds}
                    onChange={(v) =>
                        onTriggerConfigChange({
                            ...triggerConfig,
                            group_ids: v.map((id) => Number(id)).filter((n) => n > 0),
                        })
                    }
                    searchable
                    clearable
                    required={code ? (TRIGGER_REQUIRES_GROUPS as readonly string[]).includes(code) : false}
                    size="sm"
                />
            )}
            {!code && (
                <Text size="sm" c="dimmed">
                    Choose a trigger type to see its settings.
                </Text>
            )}
        </Stack>
    );
}