/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { ActionIcon, Button, Card, Group, Grid, MultiSelect, NumberInput, Select, Stack, Switch, Tabs, Text, TextInput } from '@mantine/core';
import { IconPlus, IconTrash, IconCopy } from '@tabler/icons-react';
import { useLookupsByType } from '../../../../../hooks/useLookups';
import { ACTION_SCHEDULE_TYPES, TIME_PERIOD, WEEKDAYS } from '../../../../../constants/lookups.constants';
import { useAllGroups } from '../../../../../hooks/useGroups';
import { useDataTables } from '../../../../../hooks/useData';
import { useAssets } from '../../../../../hooks/useAssets';
import { assetFileLabel } from '../../assets/assets.utils';
import { ConditionBuilderField } from '../../shared/field-components/ConditionBuilderField';
import dynamic from 'next/dynamic';
import { DateTimePicker, TimeInput } from '@mantine/dates';
import { useActionTranslations } from '../../../../../hooks/useActionTranslations';
import { GroupedTranslationInput } from '../grouped-translation-input/GroupedTranslationInput';
import { usePageKeywords } from '../../../../../hooks/usePageKeywords';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { SchemaConfigForm } from '../../shared/schema-config-form';
import { usePluginJobTypes } from '../../plugins/hooks/usePluginJobTypes';
import type { IPluginJobType } from '../../plugins/hooks/pluginJobTypes.types';
import type {
    IActionConfig,
    IActionBlockConfig,
    IActionJobConfig,
    IActionReminderConfig,
    IActionScheduleTimeConfig,
    IActionNotificationConfig,
} from '../../../../../types/requests/admin/actions.types';
import { ActionStopRulesEditor } from '../action-stop-rules/ActionStopRulesEditor';
import { RandomizationModeSelect } from '../action-randomization/RandomizationModeSelect';
import { FromRecordFieldScheduleFields } from '../action-schedule/FromRecordFieldScheduleFields';
import { useActionTableDateColumns } from '../action-schedule/useActionTableDateColumns';
import {
    copyBlockWithoutKeys,
    copyJobWithoutKeys,
    copyReminderWithoutKey,
    newElementKey,
    notificationTranslationBase,
    plainTextOf,
    textInEveryLanguage,
} from './config-keys';
import { OVERWRITE_VARIABLE_OPTIONS, sanitizeActionConfigOnLoad } from './sanitize-config';
// Removed custom CSS import - using Mantine and Tailwind instead

const CORE_JOB_TYPE_OPTIONS = [
    { value: 'add_group', label: 'Add group' },
    { value: 'remove_group', label: 'Remove group' },
    { value: 'notification', label: 'Schedule notification' },
    { value: 'notification_with_reminder', label: 'Schedule notification with reminders' },
    { value: 'notification_with_reminder_for_diary', label: 'Schedule notification with reminders for a diary' },
];

function isCoreJobType(jobType: string | undefined): boolean {
    return Boolean(jobType && CORE_JOB_TYPE_OPTIONS.some((opt) => opt.value === jobType));
}

function defaultsFromSchema(jobType: IPluginJobType): Record<string, unknown> {
    const schema = jobType.config_schema;
    const properties =
        schema && typeof schema === 'object' && 'properties' in schema && schema.properties
            ? schema.properties
            : {};
    const next: Record<string, unknown> = {};
    for (const [key, prop] of Object.entries(properties)) {
        if (prop && typeof prop === 'object' && 'default' in prop && (prop as { default?: unknown }).default !== undefined) {
            next[key] = (prop as { default: unknown }).default;
        }
    }
    return next;
}

/**
 * Default notification subject/body placeholder templates for new actions.
 * They are shown as input placeholder hints (not seeded values) so the admin
 * sees a suggested message that disappears as soon as they type. They demonstrate
 * the placeholders the backend expands at send time:
 *   {{user_name}}, {{user_email}}, {{user_code}}, {{id_users}}
 * Keyed by locale prefix so each language gets a localized hint.
 */
const NOTIFICATION_TEMPLATES: Record<string, { subject: string; body: string }> = {
    de: {
        subject: 'Benachrichtigung für {{user_name}}',
        body: `Hallo {{user_name}},

dies ist eine Benachrichtigung der SelfHelp-Plattform.
Ihr Verifizierungscode: {{user_code}}
Ihre E-Mail-Adresse: {{user_email}}
Ihre Benutzer-ID: {{id_users}}

Bitte antworten Sie nicht auf diese E-Mail.`,
    },
    default: {
        subject: 'Notification for {{user_name}}',
        body: `Hello {{user_name}},

This is a notification from the SelfHelp platform.
Your verification code: {{user_code}}
Your email address: {{user_email}}
Your user ID: {{id_users}}

Please do not reply to this email.`,
    },
};

function templateForLocale(locale: string | undefined): { subject: string; body: string } {
    const key = (locale || '').slice(0, 2).toLowerCase();
    return NOTIFICATION_TEMPLATES[key] || NOTIFICATION_TEMPLATES.default;
}

// Global rule: Use Mantine components if any styles are needed, create module CSS
// This ensures consistent styling and better maintainability

const MonacoFieldEditor = dynamic(() => import('../../shared/monaco-field-editor/MonacoFieldEditor').then(m => m.MonacoFieldEditor), { ssr: false });

interface IActionConfigBuilderProps {
    actionId?: number;
    /** The action's record table (record triggers); used for record-date schedule columns. */
    recordDataTableId?: number;
    value?: IActionConfig;
    onChange: (cfg: IActionConfig) => void;
    onTranslationsChange?: (translations: { [key: string]: { [languageId: number]: string } }) => void;
    /**
     * Interpolation `{{ }}` picker variables (token => label) for the action's
     * notification subject + body editors — `recipient.*`, `record.*`,
     * `system.*`, `globals.*` (issue #56 v2).
     */
    dataVariables?: Record<string, string>;
}

function ensureArray<T>(arr: T[] | undefined): T[] { return Array.isArray(arr) ? arr : []; }
function ensureStringArray(arr: unknown): string[] {
    return Array.isArray(arr) ? arr.map((item) => String(item)) : [];
}
function toOrdinal(n: number): string {
    const s = ["th", "st", "nd", "rd"], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
const repeatEveryOptions = Array.from({ length: 30 }, (_, i) => {
    const value = String(i + 1);
    const label = i === 0 ? 'Every' : `Every ${toOrdinal(i + 1)}`;
    return { value, label };
});
const ordinal20Options = Array.from({ length: 20 }, (_, i) => ({ value: String(i + 1), label: toOrdinal(i + 1) }));
const daysOfMonthOptions = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));

export function ActionConfigBuilder({ actionId, recordDataTableId, value, onChange, onTranslationsChange, dataVariables }: IActionConfigBuilderProps) {
    const [config, setConfig] = useState<IActionConfig>(sanitizeActionConfigOnLoad(value) || { blocks: [] });
    const lastPropJsonRef = useRef<string>(JSON.stringify(value || { blocks: [] }));
    const lastEmittedJsonRef = useRef<string>(JSON.stringify(value || { blocks: [] }));

    // Translation-related state
    const [localTranslations, setLocalTranslations] = useState<{ [key: string]: { [languageId: number]: string } }>({});

    // Load translations when editing an existing action
    const { data: actionTranslations } = useActionTranslations(actionId || 0);

    // Transform fetched translations to local format. Render-phase update that
    // runs when `actionTranslations` changes (matching the previous effect's
    // [actionTranslations] dependency), replacing the set-state-in-effect.
    const [prevActionTranslations, setPrevActionTranslations] = useState<unknown>(() => ({}));
    if (prevActionTranslations !== actionTranslations) {
        setPrevActionTranslations(actionTranslations);
        if (actionTranslations && actionTranslations.length > 0) {
            const transformed: { [key: string]: { [languageId: number]: string } } = {};

            actionTranslations.forEach((translation) => {
                if (!transformed[translation.translation_key]) {
                    transformed[translation.translation_key] = {};
                }
                // Use translation.language.id instead of translation.id_languages
                transformed[translation.translation_key][translation.language.id] = translation.content;
            });

            setLocalTranslations(transformed);
        }
    }

    // Notify parent when local translations change
    useEffect(() => {
        if (onTranslationsChange) {
            onTranslationsChange(localTranslations);
        }
    }, [localTranslations, onTranslationsChange]);

    // Sync from parent value (edit or external JSON changes) with loop prevention
    useEffect(() => {
        if (!value) return;
        const incoming = JSON.stringify(value);
        const current = JSON.stringify(config);
        // Only accept prop when it differs from current AND is not just our last emitted
        if (incoming !== current && incoming !== lastEmittedJsonRef.current) {
            lastPropJsonRef.current = incoming;
            setConfig(sanitizeActionConfigOnLoad(value));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally syncs only on incoming `value`; depending on `config` would revert local edits (feedback loop with the emit effect). Loop prevention via lastEmittedJsonRef/lastPropJsonRef.
    }, [value]);
    const scheduleTypes = useLookupsByType(ACTION_SCHEDULE_TYPES);
    const timePeriod = useLookupsByType(TIME_PERIOD);
    const weekdays = useLookupsByType(WEEKDAYS);
    const { data: pluginJobTypes = [] } = usePluginJobTypes();
    const pluginJobTypeByName = useMemo(() => {
        const map = new Map<string, IPluginJobType>();
        for (const jobType of pluginJobTypes) {
            map.set(jobType.type, jobType);
        }
        return map;
    }, [pluginJobTypes]);
    const jobTypeSelectData = useMemo(
        () => [
            ...CORE_JOB_TYPE_OPTIONS,
            ...pluginJobTypes.map((jobType) => ({
                value: jobType.type,
                label: `${jobType.label} (${jobType.plugin_id})`,
            })),
        ],
        [pluginJobTypes],
    );

    // The lists of the pickers are queries. A caller without `admin.group.read`, `admin.data.read` or
    // `admin.asset.read` has the refused list end as a query error: that picker stays empty, the others and the
    // rest of the editor work. (A bare `await` in an effect turned each refusal into an unhandled rejection and
    // stopped the lists behind it from loading.)
    const { data: allGroups } = useAllGroups();
    const groupsOptions = useMemo(
        () => (allGroups?.groups ?? []).map((g) => ({ value: String(g.id), label: g.name })),
        [allGroups],
    );
    const { data: dataTables } = useDataTables();
    const formOptions = useMemo(
        () => (dataTables?.dataTables ?? []).map((t) => ({ value: String(t.id), label: t.displayName || t.name })),
        [dataTables],
    );
    const tableNameById = useMemo(() => {
        const byId: Record<string, string> = {};
        (dataTables?.dataTables ?? []).forEach((t) => {
            byId[String(t.id)] = t.name;
        });
        return byId;
    }, [dataTables]);
    const { data: assetsPage } = useAssets({ page: 1, pageSize: 1000 });
    // The delivery URL is what an attachment stores.
    const assetOptions = useMemo(
        () => (assetsPage?.assets ?? []).map((a) => ({ value: a.url, label: assetFileLabel(a) })),
        [assetsPage],
    );

    // Load page keywords for redirect field
    const { data: pageKeywords } = usePageKeywords();
    const { languages: publicLanguages } = usePublicLanguages();
    const publicLanguageIds = useMemo(() => (publicLanguages ?? []).map((l) => l.id), [publicLanguages]);

    // Per-language placeholder hints shown inside the empty notification subject/body
    // fields. These are display-only suggestions (not seeded values) demonstrating the
    // available {{...}} placeholders; they disappear as soon as the admin types.
    const templateSubjectPlaceholders = useMemo(() => {
        const map: { [languageId: number]: string } = {};
        (publicLanguages ?? []).forEach(l => { map[l.id] = templateForLocale(l.locale).subject; });
        return map;
    }, [publicLanguages]);
    const templateBodyPlaceholders = useMemo(() => {
        const map: { [languageId: number]: string } = {};
        (publicLanguages ?? []).forEach(l => { map[l.id] = templateForLocale(l.locale).body; });
        return map;
    }, [publicLanguages]);

    // Emit to parent when config changes, but only when it differs from last emitted
    useEffect(() => {
        const nextJson = JSON.stringify(config);
        if (nextJson !== lastEmittedJsonRef.current) {
            lastEmittedJsonRef.current = nextJson;
            onChange(config);
        }
    }, [config, onChange]);

    const recordTableName = recordDataTableId ? tableNameById[String(recordDataTableId)] : undefined;
    const { data: dateColumnsData } = useActionTableDateColumns(recordTableName, !!recordTableName);
    const scheduleTypeData = useMemo(() => scheduleTypes.map(l => ({ value: l.lookupCode, label: l.lookupValue })), [scheduleTypes]);
    const timePeriodData = useMemo(() => timePeriod.map(l => ({ value: l.lookupCode, label: l.lookupValue })), [timePeriod]);
    const weekdaysData = useMemo(() => weekdays.map(l => ({ value: l.lookupCode, label: l.lookupValue })), [weekdays]);

    const addBlock = () => setConfig((prev) => ({
        ...prev,
        blocks: [
            ...ensureArray(prev.blocks),
            {
                key: newElementKey(),
                block_name: 'Block',
                jobs: [{
                    key: newElementKey(),
                    job_name: 'Job',
                    job_type: 'notification',
                    schedule_time: {
                        job_schedule_types: 'immediately'
                    },
                    notification: {
                        notification_types: 'email',
                        recipient: '{{recipient.email}}'
                    }
                }]
            }
        ]
    }));
    const copyBlock = (index: number) => setConfig((prev) => {
        const blocks = ensureArray(prev.blocks);
        const blockToCopy = blocks[index];
        if (!blockToCopy) return prev;

        const copiedBlock = {
            ...copyBlockWithoutKeys(blockToCopy),
            block_name: `${blockToCopy.block_name || 'Block'} (Copy)`
        };

        return {
            ...prev,
            blocks: [
                ...blocks.slice(0, index + 1),
                copiedBlock,
                ...blocks.slice(index + 1)
            ]
        };
    });
    const removeBlock = (index: number) => setConfig((prev) => ({ ...prev, blocks: ensureArray(prev.blocks).filter((_, i) => i !== index) }));
    const setBlock = (index: number, patch: Partial<IActionBlockConfig>) => setConfig((prev) => ({ ...prev, blocks: ensureArray(prev.blocks).map((b, i) => i === index ? { ...b, ...patch } : b) }));

    const addJob = (bIndex: number) => {
        const block = config.blocks?.[bIndex];
        const newJobIndex = ensureArray(block?.jobs).length;
        const jobKey = newElementKey();
        const tBase = notificationTranslationBase(block ?? {}, { key: jobKey }, bIndex, newJobIndex);
        setBlock(bIndex, {
            jobs: [...ensureArray(block?.jobs), {
                key: jobKey,
                job_name: 'Job',
                job_type: 'notification',
                schedule_time: {
                    job_schedule_types: 'immediately'
                },
                notification: {
                    notification_types: 'email',
                    recipient: '{{recipient.email}}',
                    subject: `${tBase}.subject`,
                    body: `${tBase}.body`
                }
            }]
        });
    };
    const copyJob = (bIndex: number, jIndex: number) => setBlock(bIndex, {
        jobs: (() => {
            const jobs = ensureArray(config.blocks?.[bIndex]?.jobs);
            const jobToCopy = jobs[jIndex];
            if (!jobToCopy) return jobs;

            const copiedJob = {
                ...copyJobWithoutKeys(jobToCopy),
                job_name: `${jobToCopy.job_name || 'Job'} (Copy)`
            };

            return [
                ...jobs.slice(0, jIndex + 1),
                copiedJob,
                ...jobs.slice(jIndex + 1)
            ];
        })()
    });
    const removeJob = (bIndex: number, jIndex: number) => setBlock(bIndex, { jobs: ensureArray(config.blocks?.[bIndex]?.jobs).filter((_, i) => i !== jIndex) });
    const setJob = (bIndex: number, jIndex: number, patch: Partial<IActionJobConfig>) => setBlock(bIndex, { jobs: ensureArray(config.blocks?.[bIndex]?.jobs).map((j, i) => i === jIndex ? { ...j, ...patch } : j) });

    const addReminder = (bIndex: number, jIndex: number) => {
        const block = config.blocks?.[bIndex];
        const job = block?.jobs?.[jIndex];
        const newReminderIndex = ensureArray(job?.reminders).length;
        const reminderKey = newElementKey();
        const reminderPrefix = notificationTranslationBase(
            block ?? {},
            job ?? {},
            bIndex,
            jIndex,
            { key: reminderKey },
            newReminderIndex,
        );

        setJob(bIndex, jIndex, {
            reminders: [...ensureArray(config.blocks?.[bIndex]?.jobs?.[jIndex]?.reminders), {
                key: reminderKey,
                condition: '',
                on_job_execute: { condition: '' },
                schedule_time: {
                    send_after: 1,
                    send_after_type: 'days'
                },
                notification: {
                    notification_types: 'email',
                    recipient: '{{recipient.email}}',
                    subject: `${reminderPrefix}.subject`,
                    body: `${reminderPrefix}.body`
                }
            }]
        });
    };

    const copyReminder = (bIndex: number, jIndex: number, rIndex: number) => setJob(bIndex, jIndex, {
        reminders: (() => {
            const reminders = ensureArray(config.blocks?.[bIndex]?.jobs?.[jIndex]?.reminders);
            const reminderToCopy = reminders[rIndex];
            if (!reminderToCopy) return reminders;

            return [
                ...reminders.slice(0, rIndex + 1),
                copyReminderWithoutKey(reminderToCopy),
                ...reminders.slice(rIndex + 1)
            ];
        })()
    });

    const removeReminder = (bIndex: number, jIndex: number, rIndex: number) => setJob(bIndex, jIndex, {
        reminders: ensureArray(config.blocks?.[bIndex]?.jobs?.[jIndex]?.reminders).filter((_, idx) => idx !== rIndex)
    });

    const setReminder = (bIndex: number, jIndex: number, rIndex: number, patch: Partial<IActionReminderConfig>) => setJob(bIndex, jIndex, {
        reminders: ensureArray(config.blocks?.[bIndex]?.jobs?.[jIndex]?.reminders).map((r, idx) => idx === rIndex ? { ...r, ...patch } : r)
    });

    // active tabs
    const [activeBlock, setActiveBlock] = useState<string>('0');
    const [activeJobByBlock, setActiveJobByBlock] = useState<Record<number, string>>({ 0: '0' });
    const [activeReminderByJobAndBlock, setActiveReminderByJobAndBlock] = useState<Record<string, string>>({ '0-0': '0' });
    // Keep active block/job indices in bounds. Render-phase update tracking the
    // previous inputs (matching the previous effect's [config.blocks, activeBlock]
    // dependency), replacing the set-state-in-effect.
    const [prevBlocksForJobs, setPrevBlocksForJobs] = useState(config.blocks);
    const [prevActiveBlock, setPrevActiveBlock] = useState(activeBlock);
    if (prevBlocksForJobs !== config.blocks || prevActiveBlock !== activeBlock) {
        setPrevBlocksForJobs(config.blocks);
        setPrevActiveBlock(activeBlock);
        // keep active indices in bounds
        const blocks = ensureArray(config.blocks);
        const bi = Number(activeBlock) || 0;
        if (bi >= blocks.length) setActiveBlock('0');

        let needsJobUpdate = false;
        const newJobMap = { ...activeJobByBlock };

        blocks.forEach((_, i) => {
            const jobs = ensureArray(blocks[i].jobs);
            const aj = Number(newJobMap[i] || '0');
            if (aj >= jobs.length) {
                newJobMap[i] = '0';
                needsJobUpdate = true;
            }
        });

        if (needsJobUpdate) {
            setActiveJobByBlock(newJobMap);
        }
    }

    // Keep reminder indices in bounds. Render-phase update tracking the previous
    // config.blocks (matching the previous effect's [config.blocks] dependency),
    // replacing the set-state-in-effect.
    const [prevBlocksForReminders, setPrevBlocksForReminders] = useState(config.blocks);
    if (prevBlocksForReminders !== config.blocks) {
        setPrevBlocksForReminders(config.blocks);
        const blocks = ensureArray(config.blocks);
        let needsReminderUpdate = false;
        const newReminderMap = { ...activeReminderByJobAndBlock };

        blocks.forEach((_, i) => {
            const jobs = ensureArray(blocks[i].jobs);
            jobs.forEach((_, j) => {
                const reminders = ensureArray(jobs[j].reminders);
                const key = `${i}-${j}`;
                const ar = Number(newReminderMap[key] || '0');
                if (ar >= reminders.length) {
                    newReminderMap[key] = '0';
                    needsReminderUpdate = true;
                }
            });
        });

        if (needsReminderUpdate) {
            setActiveReminderByJobAndBlock(newReminderMap);
        }
    }

    // memoized date value for Mantine component, avoids TS complaints
    const deadlineStr = (config?.repeater_until_date?.deadline ?? '') as unknown as string;
    const deadlineDate = useMemo<Date | null>(() => {
        if (!deadlineStr) return null;
        const d = new Date(deadlineStr);
        return isNaN(d.getTime()) ? null : d;
    }, [deadlineStr]);

    const top = (
        <Stack gap="md">
            {/* Main Configuration Options */}
            <Card withBorder>
                <Stack gap="md">
                    <Text fw={600}>Configuration Options</Text>

                    {/* Configuration Layout */}
                    <Grid align="flex-start">
                        {/* Left side - Switches */}
                        <Grid.Col span={10}>
                            <Stack gap="sm">
                                {/* Core Options Row */}
                                <Group gap="lg" align="center">
                                    <Switch
                                        checked={!!config.randomize}
                                        onChange={(e) => {
                                            const checked = e.currentTarget.checked;
                                            setConfig({
                                                ...config,
                                                randomize: checked,
                                                ...(!checked ? { randomization_mode: undefined } : {}),
                                            });
                                        }}
                                        label="Randomize"
                                        size="sm"
                                    />
                                    <Switch
                                        checked={!!config.repeat}
                                        onChange={(e) => setConfig({ ...config, repeat: e.currentTarget.checked })}
                                        label="Repeat"
                                        size="sm"
                                    />
                                    <Switch
                                        checked={!!config.repeat_until_date}
                                        onChange={(e) => setConfig({ ...config, repeat_until_date: e.currentTarget.checked })}
                                        label="Repeat until date"
                                        size="sm"
                                    />
                                    <Switch
                                        checked={!!config.target_groups}
                                        onChange={(e) => setConfig({ ...config, target_groups: e.currentTarget.checked })}
                                        label="Target groups"
                                        size="sm"
                                    />
                                    <Switch
                                        checked={!!config.overwrite_variables}
                                        onChange={(e) => setConfig({ ...config, overwrite_variables: e.currentTarget.checked })}
                                        label="Overwrite variables"
                                        size="sm"
                                    />
                                </Group>

                                {/* Cleanup Options Row */}
                                <Group gap="lg" align="center">
                                    <Switch
                                        checked={!!config.clear_existing_jobs_for_action}
                                        onChange={(e) => setConfig({ ...config, clear_existing_jobs_for_action: e.currentTarget.checked })}
                                        label="Clear Scheduled Jobs for This Action"
                                        size="sm"
                                    />
                                    <Switch
                                        checked={!!config.clear_existing_jobs_for_record_and_action}
                                        onChange={(e) => setConfig({ ...config, clear_existing_jobs_for_record_and_action: e.currentTarget.checked })}
                                        label="Clear Scheduled Jobs for This Action & Record"
                                        size="sm"
                                    />
                                </Group>
                            </Stack>
                        </Grid.Col>

                        {/* Right side - Global Condition */}
                        <Grid.Col span={2}>
                            <Stack gap="sm">
                                {/* <Text fw={600} size="sm">Global Condition</Text> */}
                                <ConditionBuilderField fieldId={1} fieldName="root.condition" value={config.condition || ''} onChange={(v) => setConfig((p) => ({ ...p, condition: v }))} />
                            </Stack>
                        </Grid.Col>
                    </Grid>
                </Stack>
            </Card>

            {/* Conditional Configuration Sections */}
            <Grid className="overflow-x-hidden overflow-y-hidden">
                {/* Randomization Options */}
                {config.randomize && (
                    <Grid.Col span={6}>
                        <Card withBorder className="overflow-y-hidden">
                            <Stack gap="sm">
                                <Text fw={600} size="sm">Randomization</Text>
                                <RandomizationModeSelect
                                    value={config.randomization_mode}
                                    onChange={(randomization_mode) => setConfig({ ...config, randomization_mode })}
                                />
                                <Group grow>
                                    <Switch
                                        checked={!!(config.randomizer?.even_presentation)}
                                        onChange={(e) => setConfig({ ...config, randomizer: { ...(config.randomizer || {}), even_presentation: e.currentTarget.checked } })}
                                        label="Even presentation"
                                        size="sm"
                                    />
                                    <NumberInput
                                        label="Random elements"
                                        min={1}
                                        value={config.randomizer?.random_elements ?? 1}
                                        onChange={(v) => setConfig({ ...config, randomizer: { ...(config.randomizer || {}), random_elements: Number(v) || 1 } })}
                                        size="sm"
                                    />
                                </Group>
                            </Stack>
                        </Card>
                    </Grid.Col>
                )}

                {/* Target Groups */}
                {config.target_groups && (
                    <Grid.Col span={config.randomize ? 6 : 12}>
                        <Card withBorder className="overflow-y-hidden">
                            <Stack gap="sm">
                                <Text fw={600} size="sm">Target Groups</Text>
                                <MultiSelect
                                    label="Select groups"
                                    data={groupsOptions}
                                    value={config.selected_target_groups || []}
                                    onChange={(v) => setConfig({ ...config, selected_target_groups: v })}
                                    searchable
                                    clearable
                                    size="sm"
                                />
                            </Stack>
                        </Card>
                    </Grid.Col>
                )}

                {/* Overwrite Variables */}
                {config.overwrite_variables && (
                    <Grid.Col span={12}>
                        <Card withBorder className="overflow-y-hidden">
                            <Stack gap="sm">
                                <Text fw={600} size="sm">Variable Overrides</Text>
                                <MultiSelect
                                    label="Variables to override"
                                    data={[...OVERWRITE_VARIABLE_OPTIONS]}
                                    value={config.selected_overwrite_variables || []}
                                    onChange={(v) => setConfig({ ...config, selected_overwrite_variables: v })}
                                    searchable
                                    clearable
                                    size="sm"
                                />
                            </Stack>
                        </Card>
                    </Grid.Col>
                )}
            </Grid>

            {/* Scheduling Options */}
            {(config.repeat || config.repeat_until_date) && (
                <Card withBorder>
                    <Stack gap="md">
                        <Text fw={600}>Scheduling Configuration</Text>

                        {config.repeat && (
                            <div>
                                <Text fw={500} size="sm" mb="xs">Standard Repeat</Text>
                                <Grid gap="sm" align="end">
                                    <Grid.Col span={3}>
                                        <NumberInput
                                            label="Occurrences"
                                            min={1}
                                            value={config.repeater?.occurrences ?? 1}
                                            onChange={(v) => setConfig({ ...config, repeater: { ...(config.repeater || {}), occurrences: Number(v) || 1 } })}
                                            size="sm"
                                        />
                                    </Grid.Col>
                                    <Grid.Col span={3}>
                                        <Select
                                            label="Frequency"
                                            data={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]}
                                            value={config.repeater?.frequency || null}
                                            onChange={(v) => setConfig({ ...config, repeater: { ...(config.repeater || {}), frequency: v || undefined } })}
                                            size="sm"
                                        />
                                    </Grid.Col>
                                    {config.repeater?.frequency === 'week' && (
                                        <Grid.Col span={6}>
                                            <MultiSelect
                                                label="Week days"
                                                data={weekdaysData}
                                                value={ensureStringArray(config.repeater?.daysOfWeek)}
                                                onChange={(v) => setConfig({ ...config, repeater: { ...(config.repeater || {}), daysOfWeek: v } })}
                                                searchable
                                                clearable
                                                size="sm"
                                            />
                                        </Grid.Col>
                                    )}
                                    {config.repeater?.frequency === 'month' && (
                                        <Grid.Col span={6}>
                                            <MultiSelect
                                                label="Month days"
                                                data={daysOfMonthOptions}
                                                value={ensureStringArray(config.repeater?.daysOfMonth)}
                                                onChange={(v) => setConfig({ ...config, repeater: { ...(config.repeater || {}), daysOfMonth: v } })}
                                                searchable
                                                clearable
                                                size="sm"
                                            />
                                        </Grid.Col>
                                    )}
                                </Grid>
                            </div>
                        )}

                        {config.repeat_until_date && (
                            <div>
                                <Text fw={500} size="sm" mb="xs">Repeat Until Deadline</Text>
                                <Grid gap="sm" align="end">
                                    <Grid.Col span={4}>
                                        <DateTimePicker
                                            label="Deadline"
                                            value={deadlineDate}
                                            onChange={(val) => setConfig({
                                                ...config,
                                                repeater_until_date: {
                                                    ...(config.repeater_until_date || {}),
                                                    deadline: val ? (val as unknown as Date).toISOString() : ''
                                                }
                                            })}
                                            size="sm"
                                        />
                                    </Grid.Col>
                                    <Grid.Col span={2}>
                                        <TimeInput
                                            label="Schedule at"
                                            value={config.repeater_until_date?.schedule_at || ''}
                                            onChange={(e) => setConfig({ ...config, repeater_until_date: { ...(config.repeater_until_date || {}), schedule_at: (e.currentTarget as HTMLInputElement).value } })}
                                            size="sm"
                                        />
                                    </Grid.Col>
                                    <Grid.Col span={3}>
                                        <Select
                                            label="Repeat every"
                                            data={repeatEveryOptions}
                                            value={String(config.repeater_until_date?.repeat_every ?? 1)}
                                            onChange={(v) => setConfig({ ...config, repeater_until_date: { ...(config.repeater_until_date || {}), repeat_every: Number(v) || 1 } })}
                                            size="sm"
                                        />
                                    </Grid.Col>
                                    <Grid.Col span={3}>
                                        <Select
                                            label="Frequency"
                                            data={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]}
                                            value={config.repeater_until_date?.frequency || null}
                                            onChange={(v) => setConfig({ ...config, repeater_until_date: { ...(config.repeater_until_date || {}), frequency: v || undefined } })}
                                            size="sm"
                                        />
                                    </Grid.Col>
                                </Grid>

                                {(config.repeater_until_date?.frequency === 'week' || config.repeater_until_date?.frequency === 'month') && (
                                    <Grid gap="sm" mt="sm">
                                        {config.repeater_until_date?.frequency === 'week' && (
                                            <Grid.Col span={6}>
                                                <MultiSelect
                                                    label="Week days"
                                                    data={weekdaysData}
                                                    value={ensureStringArray(config.repeater_until_date?.daysOfWeek)}
                                                    onChange={(v) => setConfig({ ...config, repeater_until_date: { ...(config.repeater_until_date || {}), daysOfWeek: v } })}
                                                    searchable
                                                    clearable
                                                    size="sm"
                                                />
                                            </Grid.Col>
                                        )}
                                        {config.repeater_until_date?.frequency === 'month' && (
                                            <Grid.Col span={6}>
                                                <MultiSelect
                                                    label="Month days"
                                                    data={daysOfMonthOptions}
                                                    value={ensureStringArray(config.repeater_until_date?.daysOfMonth)}
                                                    onChange={(v) => setConfig({ ...config, repeater_until_date: { ...(config.repeater_until_date || {}), daysOfMonth: v } })}
                                                    searchable
                                                    clearable
                                                    size="sm"
                                                />
                                            </Grid.Col>
                                        )}
                                    </Grid>
                                )}
                            </div>
                        )}
                    </Stack>
                </Card>
            )}

            <ActionStopRulesEditor
                value={config.stop_rules ?? []}
                onChange={(stop_rules) => setConfig({ ...config, stop_rules })}
                dataTableOptions={formOptions}
                groupOptions={groupsOptions}
            />
        </Stack>
    );

    const renderScheduleTime = (job: IActionJobConfig, onPatch: (patch: Partial<IActionJobConfig>) => void, blockIndex: number, jobIndex: number) => {
        const st = job.schedule_time || {};
        const customDate: Date | null = st.custom_time ? new Date(String(st.custom_time)) : null;
        return (
            <Card withBorder>
                <Stack gap="sm">
                    <Group align="end" gap="sm">
                        <Select
                            label="Schedule type"
                            data={scheduleTypeData}
                            value={st.job_schedule_types || null}
                            onChange={(v) => onPatch({ schedule_time: { ...st, job_schedule_types: v || undefined } })}
                            searchable
                            size="sm"
                            flex={1}
                        />
                        <div className="w-[220px]">
                            <ConditionBuilderField
                                fieldId={2000 + blockIndex * 100 + jobIndex}
                                fieldName={`blocks.${blockIndex}.jobs.${jobIndex}.condition`}
                                value={job.condition || ''}
                                onChange={(v) => onPatch({ condition: v })}
                                addLabel="Job Condition"
                                editLabel="Edit Job Condition"
                            />
                        </div>
                        <div className="w-[220px]">
                            <ConditionBuilderField
                                fieldId={2500 + blockIndex * 100 + jobIndex}
                                fieldName={`blocks.${blockIndex}.jobs.${jobIndex}.on_job_execute.condition`}
                                value={job.on_job_execute?.condition || ''}
                                onChange={(v) => onPatch({ on_job_execute: { ...(job.on_job_execute || {}), condition: v } })}
                                addLabel="Job Condition on Execute"
                                editLabel="Edit Job Condition on Execute"
                            />
                        </div>
                    </Group>

                    {st.job_schedule_types === 'after_period' && (
                        <Grid gap="sm">
                            <Grid.Col span={4}>
                                <NumberInput
                                    label="Send after"
                                    min={1}
                                    value={st.send_after ?? 1}
                                    onChange={(v) => onPatch({ schedule_time: { ...st, send_after: Number(v) || 1 } })}
                                    size="sm"
                                />
                            </Grid.Col>
                            <Grid.Col span={4}>
                                <Select
                                    label="Unit"
                                    data={timePeriodData}
                                    value={st.send_after_type || 'days'}
                                    onChange={(v) => onPatch({ schedule_time: { ...st, send_after_type: v || 'days' } })}
                                    size="sm"
                                />
                            </Grid.Col>
                            <Grid.Col span={4}>
                                <TimeInput
                                    label="at"
                                    value={st.send_on_day_at || ''}
                                    onChange={(e) => onPatch({ schedule_time: { ...st, send_on_day_at: (e.currentTarget as HTMLInputElement).value || '' } })}
                                    withSeconds={false}
                                    size="sm"
                                />
                            </Grid.Col>
                        </Grid>
                    )}

                    {st.job_schedule_types === 'after_period_on_day_at_time' && (
                        <Grid gap="sm">
                            <Grid.Col span={4}>
                                <Select
                                    label="Send on"
                                    data={ordinal20Options}
                                    value={st.send_on || null}
                                    onChange={(v) => onPatch({ schedule_time: { ...st, send_on: v || undefined } })}
                                    size="sm"
                                />
                            </Grid.Col>
                            <Grid.Col span={4}>
                                <Select
                                    label="Week day"
                                    data={weekdaysData}
                                    value={st.send_on_day || null}
                                    onChange={(v) => onPatch({ schedule_time: { ...st, send_on_day: v || undefined } })}
                                    size="sm"
                                />
                            </Grid.Col>
                            <Grid.Col span={4}>
                                <TimeInput
                                    label="at"
                                    value={st.send_on_day_at || ''}
                                    onChange={(e) => onPatch({ schedule_time: { ...st, send_on_day_at: (e.currentTarget as HTMLInputElement).value || '' } })}
                                    withSeconds={false}
                                    size="sm"
                                />
                            </Grid.Col>
                        </Grid>
                    )}

                    {st.job_schedule_types === 'on_fixed_datetime' && (
                        <DateTimePicker
                            label="Select date and time"
                            value={customDate ?? null}
                            onChange={(val) => onPatch({ schedule_time: { ...st, custom_time: val ? new Date(val as unknown as string).toISOString() : '' } })}
                            size="sm"
                        />
                    )}

                    {st.job_schedule_types === 'from_record_field' && (
                        <FromRecordFieldScheduleFields
                            schedule={st}
                            onChange={(schedule_time) => onPatch({ schedule_time })}
                            dateColumnOptions={dateColumnsData?.options ?? []}
                            noDateColumns={!recordTableName || (dateColumnsData?.empty ?? true)}
                        />
                    )}
                </Stack>
            </Card>
        );
    };

    const renderNotification = (
        job: { notification?: IActionNotificationConfig },
        onPatch: (patch: { notification?: IActionNotificationConfig }) => void,
        blockIndex: number,
        jobIndex: number,
        reminderIndex?: number,
        block?: IActionBlockConfig,
        parentJob?: IActionJobConfig,
        reminder?: IActionReminderConfig,
    ) => {
        const n = job.notification || {};
        // A plain text in `subject` / `body` (an action written through the API) is shown, as the text of every language,
        // until the person edits it: then the text key takes its place.
        const subjectPlain = plainTextOf(n.subject, localTranslations);
        const bodyPlain = plainTextOf(n.body, localTranslations);

        const isReminder = reminderIndex !== undefined;
        const prefix = isReminder
            ? notificationTranslationBase(block ?? {}, parentJob ?? {}, blockIndex, jobIndex, reminder ?? {}, reminderIndex)
            : notificationTranslationBase(block ?? {}, parentJob ?? {}, blockIndex, jobIndex);
        return (
            <Card withBorder>
                <Stack gap="sm">
                    <Select
                        label="Notification type"
                        data={[{ value: 'email', label: 'Email' }, { value: 'push_notification', label: 'Push notification' }]}
                        value={n.notification_types || 'email'}
                        onChange={(v) => onPatch({ notification: { ...n, notification_types: v || 'email' } })}
                        size="sm"
                    />


                    {/* Email-specific fields */}
                    {(n.notification_types || 'email') === 'email' && (
                        <div className="flex gap-4 items-start">
                            <div className="flex-1">
                                <TextInput
                                    label="Send To (recipient)"
                                    description="Enter recipient email address"
                                    placeholder="user@example.com"
                                    value={n.recipient || "{{recipient.email}}"}
                                    onChange={(e) => onPatch({ notification: { ...n, recipient: e.currentTarget.value } })}
                                    required
                                    size="sm"
                                />
                            </div>
                            <div className="flex-1">
                                <MultiSelect
                                    label="Attachments"
                                    description="Select attachments"
                                    data={assetOptions}
                                    value={n.attachments || []}
                                    onChange={(v) => onPatch({ notification: { ...n, attachments: v } })}
                                    searchable
                                    clearable
                                    size="sm"
                                />
                            </div>
                        </div>
                    )}

                    {/* Push notification specific fields */}
                    {n.notification_types === 'push_notification' && (
                        <div className="flex gap-4 items-start">
                            <div className="flex-1">
                                <TextInput
                                    label="Send To (recipient)"
                                    description="Use @users for all users, or specify individual recipients"
                                    placeholder="@users"
                                    value={n.recipient || "@users"}
                                    onChange={(e) => onPatch({ notification: { ...n, recipient: e.currentTarget.value } })}
                                    required
                                    size="sm"
                                />
                            </div>
                            <div className="flex-1">
                                <Select
                                    label="Redirect to URL"
                                    description="Select page keyword"
                                    data={(pageKeywords || []).map(keyword => ({
                                        value: keyword.value,
                                        label: keyword.text
                                    }))}
                                    value={n.redirect_url || ''}
                                    onChange={(value) => onPatch({ notification: { ...n, redirect_url: value || '' } })}
                                    placeholder="Search and select page keyword..."
                                    searchable
                                    clearable
                                    size="sm"
                                />
                            </div>
                        </div>
                    )}

                    {/* Subject and Body fields for both email and push notifications */}
                    <GroupedTranslationInput
                        dataVariables={dataVariables}
                        subjectValue={subjectPlain !== null ? textInEveryLanguage(subjectPlain, publicLanguageIds) : localTranslations[`${prefix}.subject`] || {}}
                        bodyValue={bodyPlain !== null ? textInEveryLanguage(bodyPlain, publicLanguageIds) : localTranslations[`${prefix}.body`] || {}}
                        subjectPlaceholder={n.notification_types === 'email' ? "Enter email subject" : "Enter notification title"}
                        bodyPlaceholder={n.notification_types === 'email' ? "Enter email body content" : "Enter notification message"}
                        subjectPlaceholders={n.notification_types === 'email' ? templateSubjectPlaceholders : undefined}
                        bodyPlaceholders={n.notification_types === 'email' ? templateBodyPlaceholders : undefined}
                        onSubjectChange={(translations) => {
                            setLocalTranslations(prev => ({
                                ...prev,
                                [`${prefix}.subject`]: translations

                            }));
                            // Only store the translation key if it doesn't exist, or if the value is a plain text that the key replaces
                        if (!n.subject || subjectPlain !== null) {
                          onPatch({
                            notification: {
                              ...n,
                              subject: `${prefix}.subject`,
                            },
                          });
                        }
                        }}
                        onBodyChange={(translations) => {
                            setLocalTranslations((prev) => ({
                              ...prev,
                              [`${prefix}.body`]: translations,
                            }));
                            // Only store the translation key if it doesn't exist, or if the value is a plain text that the key replaces
                            if (!n.body || bodyPlain !== null) {
                              onPatch({
                                notification: { ...n, body: `${prefix}.body` },
                              });
                            }
                        }}
                    />
                </Stack>
            </Card>
        );
    };

    const renderReminderScheduleTime = (reminder: IActionReminderConfig, onPatch: (patch: { schedule_time?: IActionScheduleTimeConfig }) => void, parentJobType: string) => {
        const st = reminder.schedule_time || {};
        return (
            <Card withBorder>
                <Stack gap="sm">
                    <Text size="sm" fw={600}>Reminder schedule time</Text>
                    <Text size="xs" c="dimmed">Define how much time after the notification, the reminder will be sent</Text>

                    <Group align="end" gap="sm">
                        <NumberInput
                            label="Send after"
                            min={1}
                            value={st.send_after ?? 1}
                            onChange={(v) => onPatch({ schedule_time: { ...st, send_after: Number(v) || 1 } })}
                            size="sm"
                            flex={1}
                        />
                        <Select
                            label="&nbsp;"
                            data={timePeriodData}
                            value={st.send_after_type || 'days'}
                            onChange={(v) => onPatch({ schedule_time: { ...st, send_after_type: v || 'days' } })}
                            size="sm"
                            w={120}
                        />
                    </Group>

                    {/* Additional fields for diary reminders */}
                    {parentJobType === 'notification_with_reminder_for_diary' && (
                        <div>
                            <Group align="end" gap="sm">
                                <NumberInput
                                    label="Valid for"
                                    min={1}
                                    value={st.valid ?? 1}
                                    onChange={(v) => onPatch({ schedule_time: { ...st, valid: Number(v) || 1 } })}
                                    size="sm"
                                    flex={1}
                                />
                                <Select
                                    label="&nbsp;"
                                    data={timePeriodData}
                                    value={st.valid_type || 'hours'}
                                    onChange={(v) => onPatch({ schedule_time: { ...st, valid_type: v || 'hours' } })}
                                    size="sm"
                                    w={120}
                                />
                            </Group>
                            <Text size="xs" c="dimmed" mt="xs">
                                For how much time the reminder is valid after it was sent
                            </Text>
                        </div>
                    )}
                </Stack>
            </Card>
        );
    };

    const renderReminder = (
        reminder: IActionReminderConfig,
        onPatch: (patch: Partial<IActionReminderConfig>) => void,
        blockIndex: number,
        jobIndex: number,
        reminderIndex: number,
        parentJobType: string,
        block: IActionBlockConfig,
        job: IActionJobConfig,
    ) => {
        return (
            <Stack gap="sm">
                {/* Reminder conditions on same row */}
                <Group gap="sm" align="end">
                    <ConditionBuilderField
                        fieldId={3000 + blockIndex * 100 + jobIndex * 10 + reminderIndex}
                        fieldName={`blocks.${blockIndex}.jobs.${jobIndex}.reminders.${reminderIndex}.condition`}
                        value={reminder.condition || ''}
                        onChange={(v) => onPatch({ condition: v })}
                        addLabel="Add Reminder Condition"
                        editLabel="Edit Reminder Condition"
                    />
                    <ConditionBuilderField
                        fieldId={4000 + blockIndex * 100 + jobIndex * 10 + reminderIndex}
                        fieldName={`blocks.${blockIndex}.jobs.${jobIndex}.reminders.${reminderIndex}.on_job_execute.condition`}
                        value={reminder.on_job_execute?.condition || ''}
                        onChange={(v) => onPatch({ on_job_execute: { ...(reminder.on_job_execute || {}), condition: v } })}
                        addLabel="Add Reminder Execute Condition"
                        editLabel="Edit Reminder Execute Condition"
                    />
                </Group>

                {/* Reminder schedule time */}
                {renderReminderScheduleTime(reminder, onPatch, parentJobType)}

                {/* Reminder notification */}
            {renderNotification(reminder, onPatch, blockIndex, jobIndex, reminderIndex, block, job, reminder)}
            </Stack>
        );
    };

    const blocks = ensureArray(config.blocks);

    return (
        <Tabs defaultValue="builder">
            <Tabs.List>
                <Tabs.Tab value="builder">Builder</Tabs.Tab>
                <Tabs.Tab value="json">JSON</Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="builder" pt="md">
                <Stack gap="md">
                    {top}

                    <Card withBorder>
                        <Tabs value={activeBlock} onChange={(v) => setActiveBlock(v || '0')}>
                            <Group justify="space-between" mb="sm">
                                <Tabs.List>
                                    {blocks.map((b, i) => (
                                        <Tabs.Tab key={i} value={String(i)}>
                                            <Group gap={6} align="center">
                                                <Text>{b.block_name ? `${i + 1} - ${b.block_name}` : `Block ${i + 1}`}</Text>
                                            </Group>
                                        </Tabs.Tab>
                                    ))}
                                </Tabs.List>
                                <Group gap="xs">
                                    <ActionIcon aria-label="Add block" variant="light" onClick={addBlock} title="Add Block">
                                        <IconPlus size={16} />
                                    </ActionIcon>
                                    {blocks.length > 0 && (
                                        <>
                                            <ActionIcon aria-label="Copy block" variant="subtle" color="blue" onClick={() => copyBlock(Number(activeBlock) || 0)} title="Copy Block">
                                                <IconCopy size={16} />
                                            </ActionIcon>
                                            <ActionIcon aria-label="Remove block" variant="subtle" color="red" onClick={() => removeBlock(Number(activeBlock) || 0)} title="Remove Block">
                                                <IconTrash size={16} />
                                            </ActionIcon>
                                        </>
                                    )}
                                </Group>
                            </Group>

                            {blocks.map((block, bIndex) => (
                                <Tabs.Panel key={bIndex} value={String(bIndex)}>
                                    <Stack gap="sm">
                                        <Group align="end" gap="sm">
                                            <TextInput
                                                label="Block name"
                                                value={block.block_name || ''}
                                                onChange={(e) => setBlock(bIndex, { block_name: e.currentTarget.value })}
                                                size="sm"
                                                flex={1}
                                            />
                                            <div className="w-[220px]">
                                                <ConditionBuilderField
                                                    fieldId={1000 + bIndex}
                                                    fieldName={`blocks.${bIndex}.condition`}
                                                    value={block.condition || ''}
                                                    onChange={(v) => setBlock(bIndex, { condition: v })}
                                                    addLabel="Add Block Condition"
                                                    editLabel="Edit Block Condition"
                                                />
                                            </div>
                                        </Group>

                                        {/* Jobs Tabs */}
                                        <Card withBorder>
                                            <Tabs value={activeJobByBlock[bIndex] || '0'} onChange={(v) => setActiveJobByBlock((prev) => ({ ...prev, [bIndex]: v || '0' }))}>
                                                <Group justify="space-between" mb="sm">
                                                    <Tabs.List>
                                                        {ensureArray(block.jobs).map((jobIt, jIndex) => (
                                                            <Tabs.Tab key={jIndex} value={String(jIndex)}>
                                                                {jobIt?.job_name ? `${jIndex + 1} - ${jobIt.job_name}` : `Job ${jIndex + 1}`}
                                                            </Tabs.Tab>
                                                        ))}
                                                    </Tabs.List>
                                                    <Group gap="xs">
                                                        <ActionIcon aria-label="Add job" variant="light" onClick={() => addJob(bIndex)} title="Add Job">
                                                            <IconPlus size={16} />
                                                        </ActionIcon>
                                                        {ensureArray(block.jobs).length > 0 && (
                                                            <>
                                                                <ActionIcon aria-label="Copy job" variant="subtle" color="blue" onClick={() => copyJob(bIndex, Number(activeJobByBlock[bIndex] || '0'))} title="Copy Job">
                                                                    <IconCopy size={16} />
                                                                </ActionIcon>
                                                                <ActionIcon aria-label="Remove job" variant="subtle" color="red" onClick={() => removeJob(bIndex, Number(activeJobByBlock[bIndex] || '0'))} title="Remove Job">
                                                                    <IconTrash size={16} />
                                                                </ActionIcon>
                                                            </>
                                                        )}
                                                    </Group>
                                                </Group>

                                                {ensureArray(block.jobs).map((job, jIndex) => (
                                                    <Tabs.Panel key={jIndex} value={String(jIndex)}>
                                                        <Card withBorder>
                                                            <Stack gap="sm">
                                                                {/* Job Name and Type Row */}
                                                                <Group align="end" gap="sm">
                                                                    <TextInput
                                                                        label="Job name"
                                                                        value={job.job_name || ''}
                                                                        onChange={(e) => setJob(bIndex, jIndex, { job_name: e.currentTarget.value })}
                                                                        size="sm"
                                                                        flex={1}
                                                                    />
                                                                    <Select
                                                                        label="Job type"
                                                                        data={jobTypeSelectData}
                                                                        value={job.job_type || null}
                                                                        onChange={(v) => {
                                                                            const newJobType = v || undefined;
                                                                            const pluginType = newJobType
                                                                                ? pluginJobTypeByName.get(newJobType)
                                                                                : undefined;
                                                                            const isNotificationType = newJobType && newJobType.includes('notification') && isCoreJobType(newJobType);
                                                                            const wasNotificationType = job.job_type && job.job_type.includes('notification') && isCoreJobType(job.job_type);

                                                                            if (pluginType) {
                                                                                setJob(bIndex, jIndex, {
                                                                                    job_type: newJobType,
                                                                                    plugin_config: defaultsFromSchema(pluginType),
                                                                                    notification: undefined,
                                                                                    reminders: undefined,
                                                                                    reminder_form_id: undefined,
                                                                                    job_add_remove_groups: undefined,
                                                                                });
                                                                                return;
                                                                            }

                                                                            // Initialize notification object when switching to notification type
                                                                            if (isNotificationType && !wasNotificationType) {
                                                                                const tBase = notificationTranslationBase(block, job, bIndex, jIndex);
                                                                                setJob(bIndex, jIndex, {
                                                                                    job_type: newJobType,
                                                                                    plugin_config: undefined,
                                                                                    notification: {
                                                                                        notification_types: 'email',
                                                                                        recipient: '{{recipient.email}}',
                                                                                        subject: `${tBase}.subject`,
                                                                                        body: `${tBase}.body`
                                                                                    }
                                                                                });
                                                                            } else {
                                                                                setJob(bIndex, jIndex, {
                                                                                    job_type: newJobType,
                                                                                    plugin_config: undefined,
                                                                                });
                                                                            }
                                                                        }}
                                                                        size="sm"
                                                                        flex={1}
                                                                    />
                                                                    {['notification_with_reminder', 'notification_with_reminder_for_diary'].includes(job.job_type ?? '') && (
                                                                        <Select
                                                                            label="Reminder for"
                                                                            data={formOptions}
                                                                            value={job.reminder_form_id || null}
                                                                            onChange={(v) => setJob(bIndex, jIndex, { reminder_form_id: v || undefined })}
                                                                            placeholder="Select data table"
                                                                            searchable
                                                                            size="sm"
                                                                            flex={1}
                                                                        />
                                                                    )}
                                                                </Group>

                                                                {/* Schedule time */}
                                                                {renderScheduleTime(job, (patch) => setJob(bIndex, jIndex, patch), bIndex, jIndex)}

                                                                {/* Group add/remove */}
                                                                {['add_group', 'remove_group'].includes(job.job_type ?? '') && (
                                                                    <MultiSelect
                                                                        label="Group"
                                                                        data={groupsOptions}
                                                                        value={job.job_add_remove_groups || []}
                                                                        onChange={(v) => setJob(bIndex, jIndex, { job_add_remove_groups: v })}
                                                                        searchable
                                                                        size="sm"
                                                                    />
                                                                )}

                                                                {/* Plugin job config (C12) */}
                                                                {job.job_type && pluginJobTypeByName.has(job.job_type) && (
                                                                    <Card withBorder data-testid="plugin-job-config">
                                                                        <Stack gap="sm">
                                                                            <Text fw={600} size="sm">
                                                                                {pluginJobTypeByName.get(job.job_type)?.label ?? 'Plugin job'}
                                                                            </Text>
                                                                            <SchemaConfigForm
                                                                                schema={pluginJobTypeByName.get(job.job_type)?.config_schema}
                                                                                resourceFields={pluginJobTypeByName.get(job.job_type)?.resource_fields}
                                                                                value={job.plugin_config ?? {}}
                                                                                onChange={(plugin_config) => setJob(bIndex, jIndex, { plugin_config })}
                                                                                dataVariables={dataVariables}
                                                                            />
                                                                        </Stack>
                                                                    </Card>
                                                                )}

                                                                {/* Notification */}
                                                                {['notification', 'notification_with_reminder', 'notification_with_reminder_for_diary'].includes(job.job_type ?? '') && (
                                                                    renderNotification(job, (patch) => setJob(bIndex, jIndex, patch), bIndex, jIndex, undefined, block, job)
                                                                )}

                                                                {/* Reminders */}
                                                                {['notification_with_reminder', 'notification_with_reminder_for_diary'].includes(job.job_type ?? '') && (
                                                                    <Card withBorder>
                                                                        <Tabs
                                                                            value={activeReminderByJobAndBlock[`${bIndex}-${jIndex}`] || '0'}
                                                                            onChange={(v) => setActiveReminderByJobAndBlock((prev) => ({ ...prev, [`${bIndex}-${jIndex}`]: v || '0' }))}
                                                                        >
                                                                            <Group justify="space-between" mb="sm">
                                                                                <Tabs.List>
                                                                                    {ensureArray(job.reminders).map((reminder, rIndex) => (
                                                                                        <Tabs.Tab key={rIndex} value={String(rIndex)}>
                                                                                            {`Reminder ${rIndex + 1}`}
                                                                                        </Tabs.Tab>
                                                                                    ))}
                                                                                </Tabs.List>
                                                                                <Group gap="xs">
                                                                                    <Button leftSection={<IconPlus size={16} />} variant="light" onClick={() => addReminder(bIndex, jIndex)} title="Add Reminder">
                                                                                        Add Reminder
                                                                                    </Button>
                                                                                    {ensureArray(job.reminders).length > 0 && (
                                                                                        <>
                                                                                            <ActionIcon aria-label="Copy reminder"
                                                                                                variant="subtle"
                                                                                                color="blue"
                                                                                                onClick={() => copyReminder(bIndex, jIndex, Number(activeReminderByJobAndBlock[`${bIndex}-${jIndex}`] || '0'))}
                                                                                                title="Copy Reminder"
                                                                                            >
                                                                                                <IconCopy size={16} />
                                                                                            </ActionIcon>
                                                                                            <ActionIcon aria-label="Remove reminder"
                                                                                                variant="subtle"
                                                                                                color="red"
                                                                                                onClick={() => removeReminder(bIndex, jIndex, Number(activeReminderByJobAndBlock[`${bIndex}-${jIndex}`] || '0'))}
                                                                                                title="Remove Reminder"
                                                                                            >
                                                                                                <IconTrash size={16} />
                                                                                            </ActionIcon>
                                                                                        </>
                                                                                    )}
                                                                                </Group>
                                                                            </Group>

                                                                            {ensureArray(job.reminders).map((reminder, rIndex) => (
                                                                                <Tabs.Panel key={rIndex} value={String(rIndex)}>
                                                                                    <Stack gap="sm">
                                                                                        {renderReminder(reminder, (patch) => setReminder(bIndex, jIndex, rIndex, patch), bIndex, jIndex, rIndex, job.job_type ?? '', block, job)}
                                                                                    </Stack>
                                                                                </Tabs.Panel>
                                                                            ))}

                                                                            {(!job.reminders || job.reminders.length === 0) && (
                                                                                <Text size="xs" c="dimmed" ta="center" py="md">
                                                                                    No reminders configured
                                                                                </Text>
                                                                            )}
                                                                        </Tabs>
                                                                    </Card>
                                                                )}
                                                            </Stack>
                                                        </Card>
                                                    </Tabs.Panel>
                                                ))}
                                            </Tabs>
                                        </Card>
                                    </Stack>
                                </Tabs.Panel>
                            ))}
                        </Tabs>
                    </Card>
                </Stack>
            </Tabs.Panel>

            <Tabs.Panel value="json" pt="md">
                <MonacoFieldEditor value={JSON.stringify(config, null, 2)} onChange={(val) => {
                    try {
                        const parsed = JSON.parse(val || '{}');
                        setConfig(parsed);
                    } catch { }
                }} language="json" height={600} />
            </Tabs.Panel>
        </Tabs>
    );
}


