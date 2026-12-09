/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type OnChangeFn,
} from '@tanstack/react-table';
import {
  Table,
  TableTbody,
  TableTd,
  TableThead,
  TableTh,
  TableTr,
  Card,
  Group,
  TextInput,
  Select,
  Badge,
  ActionIcon,
  Text,
  Stack,
  Button,
  Menu,
  Box,
  Checkbox,
  Paper,
  Tooltip,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconSearch,
  IconTrash,
  IconDots,
  IconX,
  IconPlus,
  IconMinus,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconListDetails,
} from '@tabler/icons-react';
import { useScheduledJobs, useScheduledJobsStats } from '../../../../../hooks/useScheduledJobs';
import { useActions } from '../../../../../hooks/useActions';
import { ScheduledJobOriginCell } from './ScheduledJobOriginCell';
import { CONTENT_REMOVED_TEXT } from '../utils/job-origin.utils';
import { StatusTiles } from '../../shared/status-tiles';
import { useLookups } from '../../../../../hooks/useLookups';
import { getScheduledJobStatuses, getScheduledJobTypes, getScheduledJobSearchDateTypes } from '../../../../../utils/lookup-filters.utils';
import { type IScheduledJobFilters, type IScheduledJob, type IScheduledJobTransaction } from '../../../../../types/responses/admin/scheduled-jobs.types';
import classes from './ScheduledJobsList.module.css';
import { getJobStatusColor } from '../utils/job-status';
import { ScheduledJobActionsMenuItems } from '../utils/ScheduledJobActionsMenuItems';
import { useScheduledJobRights } from '../utils/useScheduledJobRights';
import { FilterActions, sameFilterValues } from '../../../shared/common/FilterControls';
import { EmptyState } from '../../../shared/common/EmptyState';
import { PageHeader } from '../../../shared/common/PageHeader';
import { AdminTableFooter, AdminTableSkeletonRows, SortHeader, adminTableClasses as tableStyles, ariaSort } from '../../shared/admin-table';
interface IScheduledJobsListProps {
    onViewJob?: (jobId: number) => void;
    onExecuteJob?: (jobId: number) => void;
    onDeleteJob?: (jobId: number, description: string) => void;
    onBulkDeleteJobs?: (jobIds: number[], descriptions: string[]) => void;
}

// Maps tanstack column ids to the sort fields the backend accepts. Columns not
// present here are not server-sortable and are ignored.
const SORT_FIELD_MAP: Record<string, NonNullable<IScheduledJobFilters['sort']>> = {
    id: 'id',
    date_created: 'date_create',
    date_to_be_executed: 'date_to_be_executed',
    date_executed: 'date_executed',
    description: 'description',
};

// Format date in European style
const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
};

// Format log to be user friendly
const formatVerbalLog =(log: string) => {
  try {
    const parsed = JSON.parse(log);

    if (parsed.verbal_log) {
      return parsed.verbal_log;
    }
    return log;
  } catch {
    return log;
  }
}

// Component for displaying transactions sub-table
function TransactionsSubTable({ transactions }: { transactions: IScheduledJobTransaction[] }) {
    return (
        <div style={{ marginLeft: 40, marginTop: 8, marginBottom: 16 }}>
            <Paper p="xs" withBorder bg="var(--mantine-color-default-hover)">
                <Text size="sm" fw={600} mb="xs">
                    Transactions ({transactions.length})
                </Text>
                <Table striped>
                    <TableThead>
                        <TableTr>
                            <TableTh>ID</TableTh>
                            <TableTh>Time</TableTh>
                            <TableTh>Type</TableTh>
                            <TableTh>User</TableTh>
                            <TableTh>Log</TableTh>
                        </TableTr>
                    </TableThead>
                    <TableTbody>
                        {transactions.map((transaction) => (
                            <TableTr key={transaction.transaction_id}>
                                <TableTd>{transaction.transaction_id}</TableTd>
                                <TableTd>{formatDate(transaction.transaction_time)}</TableTd>
                                <TableTd>
                                    <Badge size="xs" variant="light">
                                        {transaction.transaction_type}
                                    </Badge>
                                </TableTd>
                                <TableTd>{transaction.user}</TableTd>
                                <TableTd>
                                <Tooltip label={formatVerbalLog(transaction.transaction_verbal_log)}>
                                <Text size="sm" className={classes.descriptionText} truncate>
                                    {formatVerbalLog(transaction.transaction_verbal_log)}
                                </Text>
                                </Tooltip>
                                </TableTd>
                            </TableTr>
                        ))}
                    </TableTbody>
                </Table>
            </Paper>
        </div>
    );
}

export function ScheduledJobsList({
    onViewJob,
    onExecuteJob,
    onDeleteJob,
    onBulkDeleteJobs,
}: IScheduledJobsListProps) {
    // State for table parameters
    const [filterParams, setFilterParams] = useState<IScheduledJobFilters>({
        page: 1,
        pageSize: 20,
        dateType: 'date_to_be_executed',
        dateFrom: new Date().toISOString().split('T')[0],
        dateTo: new Date().toISOString().split('T')[0],
        includeTransactions: true,
    });

    const [params, setParams] = useState<IScheduledJobFilters>(filterParams);

    const [selectedJobs, setSelectedJobs] = useState<Set<number>>(new Set());
    // Selecting rows only serves the bulk delete, so both need admin.scheduled_job.delete.
    const { canDelete } = useScheduledJobRights();
    const [expandedJobs, setExpandedJobs] = useState<Set<number>>(new Set());

    // Real API calls
    const { data: scheduledJobsData, isFetching, error, refetch } = useScheduledJobs(params);
    const { data: statsData, isLoading: isStatsLoading, isError: isStatsError } = useScheduledJobsStats();
    const { data: lookupsData } = useLookups();
    const { data: actionsListData } = useActions({ page: 1, pageSize: 500 });

    // Process lookups for filters
    const statusOptions = lookupsData ? getScheduledJobStatuses(lookupsData.lookups) : [];
    const typeOptions = lookupsData ? getScheduledJobTypes(lookupsData.lookups) : [];
    const dateTypeOptions = lookupsData ? getScheduledJobSearchDateTypes(lookupsData.lookups) : [];
    const actionOptions = useMemo(
        () =>
            (actionsListData?.actions ?? []).map((action) => ({
                value: String(action.id),
                label: action.name,
            })),
        [actionsListData?.actions],
    );



    const scheduledJobs = useMemo(() => scheduledJobsData?.data?.scheduledJobs || [], [scheduledJobsData?.data?.scheduledJobs]);
    const pagination = {
        totalCount: scheduledJobsData?.data?.totalCount || 0,
        page: scheduledJobsData?.data?.page || 1,
        pageSize: scheduledJobsData?.data?.pageSize || 20,
        totalPages: scheduledJobsData?.data?.totalPages || 1,
    };

    // Table sorting state
    const [sorting, setSorting] = useState<SortingState>([
        { id: 'date_created', desc: true }
    ]);

    // Apply Filters (preserve the active sort so it is not lost on apply)
    const handleApplyFilters = useCallback(() => {
    setParams((prev) => ({
        ...filterParams,
        sort: prev.sort,
        sortDirection: prev.sortDirection,
        page: 1,
    }));
    }, [filterParams]);

    // Reset Filters
  const handleResetFilters = useCallback(() => {
    const defaultParams: IScheduledJobFilters = {
      page: 1,
      pageSize: 20,
      dateType: "date_to_be_executed",
      dateFrom: new Date().toISOString().split("T")[0],
      dateTo: new Date().toISOString().split("T")[0],
      includeTransactions: true,
    };
    setFilterParams(defaultParams);
    setParams(defaultParams);
  }, []);

    // Handle sorting change
    const handleSortingChange = useCallback<OnChangeFn<SortingState>>((updaterOrValue) => {
        const newSorting = typeof updaterOrValue === 'function' 
            ? updaterOrValue(sorting) 
            : updaterOrValue;
        
        setSorting(newSorting);
        
        if (newSorting.length > 0) {
            const sortField = newSorting[0];
            const backendSort = SORT_FIELD_MAP[sortField.id];
            if (!backendSort) {
                return;
            }
            setParams((prev: IScheduledJobFilters) => ({
                ...prev,
                sort: backendSort,
                sortDirection: sortField.desc ? 'desc' : 'asc',
                page: 1,
            }));
        }
    }, [sorting]);

    // Handle search
    const handleSearch = useCallback((search: string) => {
        setFilterParams(prev => ({
            ...prev,
            search,
            page: 1,
        }));
    }, []);

    // Handle search clear
    const handleClearSearch = useCallback(() => {
        setFilterParams(prev => ({
            ...prev,
            search: '',
            page: 1,
        }));
    }, []);

    // Handle page change (apply immediately so the query refetches the new page)
    const handlePageChange = useCallback((page: number) => {
        setParams(prev => ({ ...prev, page }));
        setFilterParams(prev => ({ ...prev, page }));
    }, []);

    // Handle page size change (apply immediately and reset to the first page)
    const handlePageSizeChange = useCallback((pageSize: string | null) => {
        if (!pageSize) {
            return;
        }
        const size = parseInt(pageSize, 10);
        setParams(prev => ({ ...prev, pageSize: size, page: 1 }));
        setFilterParams(prev => ({ ...prev, pageSize: size, page: 1 }));
    }, []);

    // Handle job selection
    const handleSelectJob = useCallback((jobId: number, checked: boolean) => {
        const newSelected = new Set(selectedJobs);
        if (checked) {
            newSelected.add(jobId);
        } else {
            newSelected.delete(jobId);
        }
        setSelectedJobs(newSelected);
    }, [selectedJobs]);

    // Handle select all
    const handleSelectAll = useCallback((checked: boolean) => {
        if (checked) {
            setSelectedJobs(new Set(scheduledJobs.map(job => job.id)));
        } else {
            setSelectedJobs(new Set());
        }
    }, [scheduledJobs]);

    // Handle bulk delete
    const handleBulkDelete = useCallback(() => {
        const selectedJobIds = Array.from(selectedJobs);
        const selectedJobDescriptions = scheduledJobs
            .filter(job => selectedJobs.has(job.id))
            .map(job => job.description);

        if (onBulkDeleteJobs && selectedJobIds.length > 0) {
            onBulkDeleteJobs(selectedJobIds, selectedJobDescriptions);
        }
    }, [selectedJobs, scheduledJobs, onBulkDeleteJobs]);

    // Handle row expansion
    const handleToggleExpand = useCallback((jobId: number) => {
        const newExpanded = new Set(expandedJobs);
        if (newExpanded.has(jobId)) {
            newExpanded.delete(jobId);
        } else {
            newExpanded.add(jobId);
        }
        setExpandedJobs(newExpanded);
    }, [expandedJobs]);

    // Close expanded on new set of data from api
    useEffect(() => {
    setExpandedJobs(new Set());
    }, [scheduledJobsData]);


    // Define table columns
    const allColumns = useMemo<ColumnDef<IScheduledJob>[]>(
      () => [
        {
          id: "expand",
          header: "",
          cell: ({ row }) => {
            const hasTransactions =
              row.original.transactions && row.original.transactions.length > 0;
            const isExpanded = expandedJobs.has(row.original.id);
            if (!hasTransactions) {
              return <div style={{ width: 24 }} />;
            }

            return (
              <ActionIcon aria-label={isExpanded ? 'Hide job details' : 'Show job details'} aria-expanded={isExpanded}
                variant="subtle"
                size="sm"
                onClick={() => handleToggleExpand(row.original.id)}
              >
                {isExpanded ? <IconMinus size={14} /> : <IconPlus size={14} />}
              </ActionIcon>
            );
          },
          enableSorting: false,
          size: 40,
        },
        {
          id: "select",
          header: ({ table }) => (
            <Checkbox
              checked={table.getIsAllPageRowsSelected()}
              indeterminate={table.getIsSomePageRowsSelected()}
              onChange={(event) => {
                table.toggleAllPageRowsSelected(!!event.currentTarget.checked);
                handleSelectAll(!!event.currentTarget.checked);
              }}
            />
          ),
          cell: ({ row }) => (
            <Checkbox
              checked={selectedJobs.has(row.original.id)}
              onChange={(event) =>
                handleSelectJob(row.original.id, event.currentTarget.checked)
              }
            />
          ),
          enableSorting: false,
        },
        {
          accessorKey: "id",
          header: ({ column }) => <SortHeader label="ID" column={column} />,
          cell: ({ row }) => (
            <Text size="sm" c="dimmed">
              {row.original.id}
            </Text>
          ),
          enableSorting: true,
        },
        {
          accessorKey: "date_created",
          header: ({ column }) => <SortHeader label="Entry Date" column={column} />,
          cell: ({ row }) => (
            <Text size="sm">{formatDate(row.original.date_created)}</Text>
          ),
          enableSorting: true,
        },
        {
          accessorKey: "date_to_be_executed",
          header: ({ column }) => <SortHeader label="Date to be Executed" column={column} />,
          cell: ({ row }) => (
            <Text size="sm">
              {formatDate(row.original.date_to_be_executed)}
            </Text>
          ),
          enableSorting: true,
        },
        {
          id: "calculated_time",
          header: "Calculated (timezone)",
          cell: ({ row }) => {
            const schedule = row.original.schedule;
            if (!schedule?.local_datetime) {
              return (
                <Text size="sm" c="dimmed">
                  {schedule?.timezone || "-"}
                </Text>
              );
            }
            return (
              <Stack gap={2}>
                <Text size="sm">
                  {schedule.local_datetime.replace("T", " ")}
                </Text>
                <Group gap={4} wrap="nowrap">
                  <Text size="xs" c="dimmed">
                    {schedule.timezone}
                  </Text>
                  <Badge
                    size="xs"
                    variant="light"
                    color={schedule.is_wall_clock ? "blue" : "gray"}
                  >
                    {schedule.is_wall_clock ? "wall-clock" : "relative"}
                  </Badge>
                </Group>
              </Stack>
            );
          },
          enableSorting: false,
        },
        {
          accessorKey: "date_executed",
          header: ({ column }) => <SortHeader label="Execution Date" column={column} />,
          cell: ({ row }) => (
            <Text size="sm">
              {row.original.date_executed
                ? formatDate(row.original.date_executed)
                : "-"}
            </Text>
          ),
          enableSorting: true,
        },
        {
          accessorKey: "status",
          header: "Status",
          cell: ({ row }) => (
            <Badge
              variant="light"
              color={getJobStatusColor(row.original.status)}
              size="sm"
            >
              {row.original.status}
            </Badge>
          ),
          enableSorting: false,
        },
        {
          id: "origin",
          header: "Origin",
          cell: ({ row }) => <ScheduledJobOriginCell job={row.original} />,
          enableSorting: false,
        },
        {
          accessorKey: "job_types",
          header: "Type",
          cell: ({ row }) => <Text size="sm">{row.original.job_types}</Text>,
          enableSorting: true,
        },
        {
          accessorKey: "description",
          header: "Description",
          cell: ({ row }) => (
            <Tooltip
              label={row.original.description}
              position="top-start"
              withArrow
              multiline
            >
              <Text size="sm" className={classes.descriptionText} truncate>
                {row.original.description}
              </Text>
            </Tooltip>
          ),
        },
        {
          accessorKey: "user_email",
          header: "User Email",
          cell: ({ row }) => {
            if (row.original.redacted_at) {
              return (
                <Tooltip label={new Date(row.original.redacted_at).toLocaleString()}>
                  <Text size="sm" c="dimmed">
                    {CONTENT_REMOVED_TEXT}
                  </Text>
                </Tooltip>
              );
            }
            return (
              <Tooltip
                label={row.original.user_email || "-"}
                position="top-start"
                withArrow
              >
                <Text size="sm" className={classes.recipientText} truncate>
                  {row.original.user_email || "-"}
                </Text>
              </Tooltip>
            );
          },
        },
        {
          accessorKey: "config.email.subject",
          header: "Email Subject",
          cell: ({ row }) => {
            const subject = row.original.config?.email?.subject ?? row.original.email_subject;
            if (row.original.redacted_at) {
              return (
                <Tooltip label={new Date(row.original.redacted_at).toLocaleString()}>
                  <Text size="sm" c="dimmed">
                    {CONTENT_REMOVED_TEXT}
                  </Text>
                </Tooltip>
              );
            }
            return (
              <Tooltip label={subject || "-"} position="top-start" withArrow multiline>
                <Text size="sm" className={classes.titleText} truncate>
                  {subject || "-"}
                </Text>
              </Tooltip>
            );
          },
        },
        {
          accessorKey: "user_timezone",
          header: "User Timezone",
          cell: ({ row }) => (
            <Text size="sm">{row.original.user_timezone || "-"}</Text>
          ),
        },
        {
          id: "actions",
          header: "Actions",
          cell: ({ row }) => (
            <Menu shadow="md" width={200}>
              <Menu.Target>
                <ActionIcon aria-label="Job actions" variant="subtle" size="sm">
                  <IconDots size={16} />
                </ActionIcon>
              </Menu.Target>

              <Menu.Dropdown>
                <ScheduledJobActionsMenuItems
                  jobId={row.original.id}
                  status={row.original.status}
                  statusCode={row.original.status_code}
                  description={row.original.description}
                  onViewJob={onViewJob}
                  onExecuteJob={onExecuteJob}
                  onDeleteJob={onDeleteJob}
                  onResolveDelivery={onViewJob}
                />
              </Menu.Dropdown>
            </Menu>
          ),
        },
      ],
      [
        selectedJobs,
        handleSelectJob,
        handleSelectAll,
        onViewJob,
        onExecuteJob,
        onDeleteJob,
        expandedJobs,
        handleToggleExpand,
      ],
    );
    // Without the delete right the selection column goes with the bulk delete it serves.
    const columns = useMemo(
      () => (canDelete ? allColumns : allColumns.filter((column) => column.id !== 'select')),
      [allColumns, canDelete],
    );

    // Initialize table
    // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table's useReactTable returns non-memoizable functions by design; React Compiler intentionally skips memoizing here
    const table = useReactTable({
        data: scheduledJobs,
        columns,
        getCoreRowModel: getCoreRowModel(),
        manualSorting: true,
        manualPagination: true,
        state: {
            sorting,
        },
        onSortingChange: handleSortingChange,
        enableSortingRemoval: false,
    });

    if (error) {
        return (
            <Card>
                <Text c="red" ta="center">
                    Failed to load scheduled jobs. Please try again.
                </Text>
            </Card>
        );
    }

    return (
      <div>
        <Stack gap="md">
            {/* Standardized Header using PageHeader */}
            <PageHeader
            title="Scheduled Jobs"
            subtitle="Manage and monitor scheduled jobs"
            badge={pagination.totalCount}
            badgeAriaLabel="jobs"
            >
            {canDelete && selectedJobs.size > 0 && (
                <Button
                color="red"
                leftSection={<IconTrash size={16} />}
                onClick={handleBulkDelete}
                >
                Delete Selected ({selectedJobs.size})
                </Button>
            )}
            </PageHeader>

          <StatusTiles
            noun="jobs"
            tiles={[
              { key: undefined, label: 'Total jobs', count: statsData?.total, color: 'blue', icon: IconListDetails },
              { key: 'queued', label: 'Queued', count: statsData?.queued, color: 'blue', icon: IconClock },
              { key: 'done', label: 'Done', count: statsData?.done, color: 'green', icon: IconCircleCheck },
              { key: 'failed', label: 'Failed', count: statsData?.failed, color: 'red', icon: IconCircleX },
              { key: 'deleted', label: 'Deleted', count: statsData?.deleted, color: 'gray', icon: IconTrash },
            ]}
            isLoading={isStatsLoading}
            isError={isStatsError}
            activeKey={params.status}
            cols={{ base: 2, md: 3, lg: 6 }}
          />

          {/* Advanced Filters */}
          <Paper p="md" withBorder>
            <Stack gap="md">
              <Group gap="md" wrap="nowrap">
                <TextInput
                  label="Search"
                  placeholder="Search jobs..."
                  leftSection={<IconSearch size={16} />}
                  rightSection={
                    filterParams.search ? (
                      <ActionIcon aria-label="Clear search"
                        variant="subtle"
                        size="sm"
                        onClick={handleClearSearch}
                      >
                        <IconX size={14} />
                      </ActionIcon>
                    ) : null
                  }
                  value={filterParams.search || ""}
                  onChange={(event) => handleSearch(event.currentTarget.value)}
                  className={classes.searchInput}
                />
                <Select
                  label="Status"
                  placeholder="Status"
                  data={statusOptions}
                  value={filterParams.status || ""}
                  onChange={(value) =>
                    setFilterParams((prev) => ({
                      ...prev,
                      status: value || undefined,
                      page: 1,
                    }))
                  }
                  clearable
                  className={classes.filterSelect}
                />
                <Select
                  label="Action"
                  placeholder="All actions"
                  searchable
                  clearable
                  data={actionOptions}
                  value={filterParams.actionId ? String(filterParams.actionId) : null}
                  onChange={(value) =>
                    setFilterParams((prev) => ({
                      ...prev,
                      actionId: value ? Number(value) : undefined,
                      page: 1,
                    }))
                  }
                  className={classes.filterSelect}
                />
                <Select
                  label="Type"
                  placeholder="Type"
                  data={typeOptions}
                  value={filterParams.jobType || ""}
                  onChange={(value) =>
                    setFilterParams((prev) => ({
                      ...prev,
                      jobType: value || undefined,
                      page: 1,
                    }))
                  }
                  clearable
                  className={classes.filterSelect}
                />
                <Select
                  label="Date Type"
                  placeholder="Date Type"
                  data={dateTypeOptions}
                  value={filterParams.dateType || ""}
                  onChange={(value) =>
                    setFilterParams((prev) => ({
                      ...prev,
                      dateType:
                        (value as IScheduledJobFilters["dateType"]) ||
                        "date_to_be_executed",
                      page: 1,
                    }))
                  }
                  className={classes.filterSelect}
                />
              </Group>
              <Group gap="md" wrap="nowrap">
                <DateInput
                  label="Date From"
                  placeholder="Date From"
                  value={
                    filterParams.dateFrom
                      ? new Date(filterParams.dateFrom)
                      : null
                  }
                  onChange={(date) =>
                    setFilterParams((prev) => ({
                      ...prev,
                      dateFrom: date || undefined,
                      page: 1,
                    }))
                  }
                  clearable
                  className={classes.dateFilterInput}
                />
                <DateInput
                  label="Date To"
                  placeholder="Date To"
                  value={
                    filterParams.dateTo ? new Date(filterParams.dateTo) : null
                  }
                  onChange={(date) =>
                    setFilterParams((prev) => ({
                      ...prev,
                      dateTo: date || undefined,
                      page: 1,
                    }))
                  }
                  clearable
                  className={classes.dateFilterInput}
                />
                <Select
                  label="Rows per page"
                  value={filterParams.pageSize?.toString() || "20"}
                  onChange={handlePageSizeChange}
                  data={[
                    { value: "10", label: "10" },
                    { value: "20", label: "20" },
                    { value: "50", label: "50" },
                    { value: "100", label: "100" },
                  ]}
                  withCheckIcon={false}
                  allowDeselect={false}
                  className={classes.pageSizeSelect}
                />
              </Group>
              <FilterActions
                onApply={handleApplyFilters}
                onReset={handleResetFilters}
                onRefresh={() => refetch()}
                isApplyDisabled={sameFilterValues(filterParams, params)}
              />
            </Stack>
          </Paper>

          {/* Table Section */}
          <div className={tableStyles.tableWrapper}>

            <Box className={tableStyles.tableScrollContainer}>
              <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
                <TableThead>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableTr key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableTh key={header.id} aria-sort={ariaSort(header.column)} className={tableStyles.tableHeader}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext(),
                              )}
                        </TableTh>
                      ))}
                    </TableTr>
                  ))}
                </TableThead>
                <TableTbody>
                  {/* First load: placeholder rows in the table's shape; a reload keeps the current rows. */}
                  {scheduledJobsData === undefined && isFetching && <AdminTableSkeletonRows columns={table.getVisibleLeafColumns().length} />}
                  {table.getRowModel().rows.map((row) => (
                    <React.Fragment key={row.id}>
                      <TableTr>
                        {row.getVisibleCells().map((cell) => (
                          <TableTd key={cell.id} className={tableStyles.tableCell}>
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </TableTd>
                        ))}
                      </TableTr>
                      {expandedJobs.has(row.original.id) &&
                        row.original.transactions && (
                          <TableTr>
                            <TableTd
                              colSpan={table.getAllColumns().length}
                              style={{ padding: 0, border: "none" }}
                            >
                              <TransactionsSubTable
                                transactions={row.original.transactions}
                              />
                            </TableTd>
                          </TableTr>
                        )}
                    </React.Fragment>
                  ))}
                </TableTbody>
              </Table>
            </Box>

            {/* Empty state — rendered below the table (headers stay visible,
                matching the other admin lists). */}
            {scheduledJobsData !== undefined && scheduledJobs.length === 0 && (
              <EmptyState
                title="No scheduled jobs found"
                description={
                  params.search
                    ? "Try adjusting your search criteria"
                    : params.status ||
                        params.jobType ||
                        params.dateFrom !== params.dateTo
                      ? "No jobs match your current filters"
                      : "No jobs are currently scheduled in the selected period"
                }
              />
            )}

            {/* Footer — always visible. */}
            <AdminTableFooter
              totalCount={pagination.totalCount}
              itemLabel="jobs"
              pagination={{
                page: pagination.page,
                pageSize: pagination.pageSize,
                totalPages: pagination.totalPages,
                onPageChange: handlePageChange,
              }}
            />
          </div>
        </Stack>
      </div>
    );
}
