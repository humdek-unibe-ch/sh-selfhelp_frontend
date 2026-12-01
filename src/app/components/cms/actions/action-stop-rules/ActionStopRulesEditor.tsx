/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { ActionIcon, Button, Card, Group, Select, Stack, Text } from '@mantine/core';
import { DateTimePicker } from '@mantine/dates';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import {
    STOP_RULE_LABELS,
    emptyStopRule,
    pickerValueToStopRuleAt,
    stopRuleAtToPickerValue,
    type IActionStopRule,
    type TActionStopRuleKind,
} from './stop-rule-types';

interface IActionStopRulesEditorProps {
    value: IActionStopRule[];
    onChange: (rules: IActionStopRule[]) => void;
    dataTableOptions: Array<{ value: string; label: string }>;
    groupOptions: Array<{ value: string; label: string }>;
}

const KIND_OPTIONS = (Object.keys(STOP_RULE_LABELS) as TActionStopRuleKind[]).map((kind) => ({
    value: kind,
    label: STOP_RULE_LABELS[kind],
}));

export function ActionStopRulesEditor({
    value,
    onChange,
    dataTableOptions,
    groupOptions,
}: IActionStopRulesEditorProps) {
    const rules = Array.isArray(value) ? value : [];

    const setRule = (index: number, patch: Partial<IActionStopRule>) => {
        onChange(rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)));
    };

    const addRule = () => onChange([...rules, emptyStopRule('form_finished')]);
    const removeRule = (index: number) => onChange(rules.filter((_, i) => i !== index));

    return (
        <Card withBorder>
            <Stack gap="sm">
                <Group justify="space-between">
                    <Text fw={600} size="sm">
                        Stop rules
                    </Text>
                    <Button
                        leftSection={<IconPlus size={16} />}
                        variant="light"
                        size="xs"
                        onClick={addRule}
                    >
                        Add rule
                    </Button>
                </Group>
                {rules.length === 0 && (
                    <Text size="sm" c="dimmed">
                        No stop rules — queued jobs are not cancelled except by the server defaults.
                    </Text>
                )}
                {rules.map((rule, index) => (
                    <Card key={index} withBorder padding="sm">
                        <Group align="flex-end" wrap="nowrap" gap="sm">
                            <Select
                                label="Stop when"
                                data={KIND_OPTIONS}
                                value={rule.kind}
                                onChange={(v) => {
                                    const kind = (v as TActionStopRuleKind) || 'form_finished';
                                    onChange(
                                        rules.map((r, i) =>
                                            i === index
                                                ? {
                                                      ...emptyStopRule(kind),
                                                      kind,
                                                  }
                                                : r,
                                        ),
                                    );
                                }}
                                size="sm"
                                flex={1}
                            />
                            {rule.kind === 'form_finished' && (
                                <Select
                                    label="Form table"
                                    data={dataTableOptions}
                                    value={rule.data_table_id ? String(rule.data_table_id) : null}
                                    onChange={(v) =>
                                        setRule(index, {
                                            data_table_id: v ? Number(v) : undefined,
                                        })
                                    }
                                    searchable
                                    required
                                    size="sm"
                                    flex={1}
                                />
                            )}
                            {rule.kind === 'group_left' && (
                                <Select
                                    label="Group"
                                    data={groupOptions}
                                    value={rule.group_id ? String(rule.group_id) : null}
                                    onChange={(v) => setRule(index, { group_id: v ? Number(v) : undefined })}
                                    searchable
                                    required
                                    size="sm"
                                    flex={1}
                                />
                            )}
                            {rule.kind === 'date' && (
                                <DateTimePicker
                                    label="Stop after (UTC)"
                                    value={stopRuleAtToPickerValue(rule.at)}
                                    onChange={(val) => setRule(index, { at: pickerValueToStopRuleAt(val) })}
                                    size="sm"
                                    flex={1}
                                />
                            )}
                            <ActionIcon
                                aria-label="Remove stop rule"
                                color="red"
                                variant="subtle"
                                onClick={() => removeRule(index)}
                            >
                                <IconTrash size={16} />
                            </ActionIcon>
                        </Group>
                    </Card>
                ))}
            </Stack>
        </Card>
    );
}