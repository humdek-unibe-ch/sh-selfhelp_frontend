/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState, useMemo } from 'react';
import { Card, Group, Select } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useLookupsByType } from '../../../../../hooks/useLookups';
import type { IAuditLogsListParams } from '../../../../../types/responses/admin/audit.types';
import type { ILookup } from '../../../../../types/responses/admin/lookups.types';
import { FilterActions, sameFilterValues } from '../../../shared/common/FilterControls';

interface AuditLogsFiltersProps {
    filters: IAuditLogsListParams;
    onFiltersChange: (filters: IAuditLogsListParams) => void;
    onRefresh: () => void;
}

// HTTP methods are not in the lookups.
const HTTP_METHOD_OPTIONS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const PAGE_SIZE_OPTIONS = ['10', '20', '50', '100'];

const toOptions = (lookups: ILookup[]) => lookups.map((lookup) => ({ value: lookup.lookupCode, label: lookup.lookupValue }));

// The date pickers hand back a Date or a string; the API takes YYYY-MM-DD.
function toDay(date: Date | string | null): string | undefined {
    if (!date) return undefined;
    const value = typeof date === 'string' ? new Date(date) : date;
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString().split('T')[0];
}

/**
 * The filter card of the audit log list, always shown like on the other list screens. Every field, rows per
 * page and the dates included, is a draft until Apply Filters.
 */
export function AuditLogsFilters({ filters, onFiltersChange, onRefresh }: AuditLogsFiltersProps) {
    const [draft, setDraft] = useState<IAuditLogsListParams>(filters);

    const resourceTypes = useLookupsByType('resourceTypes');
    const actions = useLookupsByType('auditActions');
    const permissionResults = useLookupsByType('permissionResults');
    const resourceTypeOptions = useMemo(() => toOptions(resourceTypes), [resourceTypes]);
    const actionOptions = useMemo(() => toOptions(actions), [actions]);
    const permissionResultOptions = useMemo(() => toOptions(permissionResults), [permissionResults]);

    const set = <K extends keyof IAuditLogsListParams>(key: K, value: IAuditLogsListParams[K]) =>
        setDraft((current) => ({ ...current, [key]: value }));

    const { page: _page, ...draftValues } = draft;
    const { page: _appliedPage, ...appliedValues } = filters;

    return (
        <Card withBorder p="md">
            <Group gap="md" align="flex-end" justify="space-between">
                <Group gap="md" style={{ flex: 1 }}>
                    <Select
                        label="Resource type"
                        placeholder="All"
                        data={resourceTypeOptions}
                        value={draft.resource_type ?? null}
                        onChange={(value) => set('resource_type', value ?? undefined)}
                        clearable
                        w={180}
                    />
                    <Select
                        label="Action"
                        placeholder="All"
                        data={actionOptions}
                        value={draft.action ?? null}
                        onChange={(value) => set('action', value ?? undefined)}
                        clearable
                        w={140}
                    />
                    <Select
                        label="Result"
                        placeholder="All"
                        data={permissionResultOptions}
                        value={draft.permission_result ?? null}
                        onChange={(value) => set('permission_result', value ?? undefined)}
                        clearable
                        w={140}
                    />
                    <Select
                        label="Method"
                        placeholder="All"
                        data={HTTP_METHOD_OPTIONS}
                        value={draft.http_method ?? null}
                        onChange={(value) => set('http_method', value ?? undefined)}
                        clearable
                        w={120}
                    />
                    <DatePickerInput
                        label="Date From"
                        placeholder="Any date"
                        value={draft.date_from ? new Date(draft.date_from) : null}
                        onChange={(date) => set('date_from', toDay(date))}
                        clearable
                        w={190}
                    />
                    <DatePickerInput
                        label="Date To"
                        placeholder="Any date"
                        value={draft.date_to ? new Date(draft.date_to) : null}
                        onChange={(date) => set('date_to', toDay(date))}
                        clearable
                        w={190}
                    />
                    <Select
                        label="Rows per page"
                        data={PAGE_SIZE_OPTIONS}
                        value={String(draft.pageSize ?? 20)}
                        onChange={(value) => set('pageSize', Number(value ?? 20))}
                        withCheckIcon={false}
                        allowDeselect={false}
                        w={110}
                    />
                </Group>
                <FilterActions
                    onApply={() => onFiltersChange(draft)}
                    onReset={() => {
                        const empty = { page: 1, pageSize: 20 };
                        setDraft(empty);
                        onFiltersChange(empty);
                    }}
                    onRefresh={onRefresh}
                    isApplyDisabled={sameFilterValues(draftValues, appliedValues)}
                />
            </Group>
        </Card>
    );
}
