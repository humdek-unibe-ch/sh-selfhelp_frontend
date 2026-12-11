/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { Stack } from '@mantine/core';
import { useAuditLogs } from '../../../../../hooks/useAuditLogs';
import { AuditLogsTable } from '../audit-logs-table/AuditLogsTable';
import { AuditLogsFilters } from '../audit-logs-filters/AuditLogsFilters';
import type { IAuditLogsListParams } from '../../../../../types/responses/admin/audit.types';

interface AuditLogsListProps {
  /** The applied filters; the page keeps them so its header Filters button can count them. */
  filters: IAuditLogsListParams;
  setFilters: (update: (prev: IAuditLogsListParams) => IAuditLogsListParams) => void;
  onViewDetails?: (auditLogId: number) => void;
}

export function AuditLogsList({ filters, setFilters, onViewDetails }: AuditLogsListProps) {

  const { data, isFetching, error, refetch } = useAuditLogs(filters);

  return (
    <Stack gap="md">
      <AuditLogsFilters
        filters={filters}
        onFiltersChange={(applied) => setFilters(() => ({ ...applied, page: 1, pageSize: applied.pageSize ?? 20 }))}
        onRefresh={() => void refetch()}
      />
      <AuditLogsTable
        data={data?.logs ?? []}
        hasData={data !== undefined}
        pagination={data?.pagination}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onViewDetails={onViewDetails}
        loading={isFetching}
        error={error}
      />
    </Stack>
  );
}
