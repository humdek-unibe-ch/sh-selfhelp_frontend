/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useMemo } from 'react';
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import {
  Text,
  Badge,
  Group,
  ActionIcon,
  Tooltip,
  Alert,
} from '@mantine/core';
import {
  IconEye,
  IconAlertCircle,
} from '@tabler/icons-react';
import { EmptyState } from '../../../shared/common/EmptyState';
import { AdminDataTable, adminTableClasses as tableStyles } from '../../shared/admin-table';
import { useAdminColumnVisibility } from '../../../../store/adminTableColumns.store';
import type { IAuditLogDetails } from '../../../../../types/responses/admin/audit.types';

interface AuditLogsTableProps {
  data: IAuditLogDetails[];
  /** The first page has arrived (it may be empty). */
  hasData: boolean;
  pagination?: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  onPageChange: (page: number) => void;
  onViewDetails?: (auditLogId: number) => void;
  loading: boolean;
  error: Error | null;
}

export function AuditLogsTable({
  data,
  hasData,
  pagination,
  onPageChange,
  onViewDetails,
  loading,
  error,
}: AuditLogsTableProps) {
  // Format CRUD permissions bit flags
  const formatCrudPermissions = (permissions: number | null): string => {
    if (permissions === null) return '-';
    const flags = [];
    if (permissions & 1) flags.push('C'); // Create
    if (permissions & 2) flags.push('R'); // Read
    if (permissions & 4) flags.push('U'); // Update
    if (permissions & 8) flags.push('D'); // Delete
    return flags.join('') || '-';
  };

  // Format timestamp
  const formatTimestamp = (timestamp: string): string => {
    return new Date(timestamp).toLocaleString();
  };

  // Get permission result badge color
  const getPermissionResultColor = (result: string): string => {
    switch (result) {
      case 'granted': return 'green';
      case 'denied': return 'red';
      case 'error': return 'orange';
      default: return 'gray';
    }
  };

  // Get action badge color
  const getActionColor = (action: string): string => {
    switch (action) {
      case 'create': return 'blue';
      case 'read': return 'green';
      case 'update': return 'orange';
      case 'delete': return 'red';
      default: return 'gray';
    }
  };

  const columns = useMemo<ColumnDef<IAuditLogDetails>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'Timestamp',
        meta: { label: 'Timestamp', pinned: true, width: 200 },
        enableHiding: false,
        cell: ({ getValue }) => (
          <Text size="sm">{formatTimestamp(getValue() as string)}</Text>
        ),
      },
      {
        id: 'user',
        accessorFn: (row) => row.user.username,
        header: 'User',
        meta: { label: 'User', width: 190 },
        enableHiding: false,
        cell: ({ row }) => (
          <div>
            <Text size="sm" fw={500}>{row.original.user.username}</Text>
            <Text size="xs" c="dimmed">{row.original.user.email}</Text>
          </div>
        ),
      },
      {
        id: 'action',
        accessorFn: (row) => row.action.lookupValue,
        header: 'Action',
        meta: { label: 'Action', width: 100 },
        cell: ({ row }) => (
          <Badge color={getActionColor(row.original.action.lookupCode)} variant="light">
            {row.original.action.lookupValue}
          </Badge>
        ),
      },
      {
        id: 'resourceType',
        accessorFn: (row) => row.resourceType.lookupValue,
        header: 'Resource type',
        meta: { label: 'Resource type', width: 140 },
        cell: ({ row }) => (
          <Badge variant="outline">
            {row.original.resourceType.lookupValue}
          </Badge>
        ),
      },
      {
        accessorKey: 'resourceId',
        header: 'Resource ID',
        meta: { label: 'Resource ID', width: 120 },
        cell: ({ getValue }) => (
          <Text size="sm">{getValue() as number}</Text>
        ),
      },
      {
        id: 'permissionResult',
        accessorFn: (row) => row.permissionResult.lookupValue,
        header: 'Result',
        meta: { label: 'Result', width: 100 },
        cell: ({ row }) => (
          <Badge color={getPermissionResultColor(row.original.permissionResult.lookupCode)} variant="light">
            {row.original.permissionResult.lookupValue}
          </Badge>
        ),
      },
      {
        accessorKey: 'crudPermission',
        header: 'Permissions',
        meta: { label: 'Permissions', width: 120 },
        cell: ({ getValue }) => (
          <Text size="sm" tt="uppercase">
            {formatCrudPermissions(getValue() as number | null)}
          </Text>
        ),
      },
      {
        accessorKey: 'httpMethod',
        header: 'Method',
        meta: { label: 'Method', width: 110 },
        cell: ({ getValue }) => (
          <Badge variant="dot">{getValue() as string}</Badge>
        ),
      },
      {
        accessorKey: 'ipAddress',
        header: 'IP address',
        meta: { label: 'IP address', width: 140 },
        cell: ({ getValue }) => (
          <Text size="sm">{getValue() as string}</Text>
        ),
      },
      {
        accessorKey: 'requestUri',
        header: 'Request URI',
        meta: { label: 'Request URI' },
        cell: ({ getValue }) => {
          const uri = getValue() as string;
          return (
            <Tooltip label={uri} openDelay={300}>
              <Text size="sm" truncate>
                {uri}
              </Text>
            </Tooltip>
          );
        },
      },
      {
        id: 'actions',
        header: 'Actions',
        meta: { width: 96 },
        cell: ({ row }) => (
          <Group gap={2} wrap="nowrap" justify="flex-end" className={tableStyles.actionsCell}>
            <Tooltip label="View details" withArrow>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label={`View details of entry ${row.original.id}`}
                onClick={() => onViewDetails?.(row.original.id)}
              >
                <IconEye size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        ),
      },
    ],
    [onViewDetails]
  );

  const { columnVisibility, onColumnVisibilityChange, defaultColumnVisibility } = useAdminColumnVisibility(
    'audit-logs',
    ['resourceId', 'crudPermission', 'httpMethod', 'ipAddress'],
  );
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table's useReactTable returns non-memoizable functions by design; React Compiler intentionally skips memoizing here
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    enableSorting: false, // Sorting is server-side driven by the parent; the table renders rows as received.
    state: { columnVisibility },
    onColumnVisibilityChange,
    initialState: { columnVisibility: defaultColumnVisibility },
  });

  if (error) {
    return (
      <Alert variant="light" color="red" title="Error loading audit logs" icon={<IconAlertCircle />}>
        {error?.message || 'An error occurred while loading audit logs'}
      </Alert>
    );
  }

  return (
    <AdminDataTable
      table={table}
      itemLabel="audit logs"
      isFirstLoad={!hasData && loading}
      isEmpty={hasData && data.length === 0}
      emptyState={<EmptyState title="No audit logs found" description="Try adjusting your filters." />}
      pagination={pagination ? {
        page: pagination.page,
        pageSize: pagination.pageSize,
        totalPages: pagination.totalPages,
        totalCount: pagination.total,
        onPageChange,
      } : undefined}
    />
  );
}
