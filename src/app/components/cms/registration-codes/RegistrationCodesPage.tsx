/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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

    Stack,
    Card,
    Group,
    Button,
    Text,
    Badge,
    ActionIcon,
    TextInput,
    NumberInput,
    Select,
    MultiSelect,
    Box} from '@mantine/core';

import {
    IconSearch,
    IconX,
    IconDownload,
    IconSparkles,
    IconCircleCheck,
    IconCircleDashed,
    IconTicket,
} from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { downloadBlobFile, generateExportFilename } from '../../../../utils/export-import.utils';
import { useRegistrationCodes, useRegistrationCodesStats, useExportRegistrationCodes, useGenerateRegistrationCodes } from '../../../../hooks/useRegistrationCodes';
import { useAllGroups } from '../../../../hooks/useGroups';
import { useAuth } from '../../../../hooks/useAuth';
import { useCanReadRegistrationCodes, useCanCreateRegistrationCodes } from '../../../../hooks/usePermissionChecks';
import { ROUTES } from '../../../../config/routes.config';
import { PageHeader } from '../../shared/common/PageHeader';
import { EmptyState } from '../../shared/common/EmptyState';
import { FilterActions, sameFilterValues } from '../../shared/common/FilterControls';
import { ModalWrapper } from '../../shared/common/CustomModal/CustomModal';
import { AdminTableFooter, AdminTableSkeletonRows, SortHeader, adminTableClasses as tableStyles, ariaSort } from '../shared/admin-table';
import { StatusTiles } from '../shared/status-tiles';
import type { IRegistrationCode, IRegistrationCodesListParams } from '../../../../types/responses/admin/registration-codes.types';

/**
 * Registration-code timestamps arrive from the backend as UTC "Y-m-d H:i:s".
 * Render them in a fixed locale + UTC zone so server and client produce
 * identical text (no hydration mismatch, no browser-locale/timezone drift).
 */
function formatTimestamp(value: string | null): string {
    if (!value) return '';
    const iso = value.includes('T') ? value : value.replace(' ', 'T') + 'Z';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
        hour12: false,
    }) + ' UTC';
}

const DEFAULT_PARAMS: IRegistrationCodesListParams = {
    page: 1,
    pageSize: 20,
    search: '',
    id_groups: undefined,
    status: undefined,
    sort: 'created_at',
    sortDirection: 'desc',
};

export function RegistrationCodesPage() {
    const router = useRouter();
    const { isLoading: isAuthLoading } = useAuth();
    const canReadRegistrationCodes = useCanReadRegistrationCodes();
    const canCreateRegistrationCodes = useCanCreateRegistrationCodes();

    const { data: groupsData } = useAllGroups();
    const exportCodes = useExportRegistrationCodes();
    const generateCodes = useGenerateRegistrationCodes();

    // Filter form state (what user is editing)
    const [filterParams, setFilterParams] = useState<IRegistrationCodesListParams>(DEFAULT_PARAMS);

    // Applied params (what is sent to the API)
    const [params, setParams] = useState<IRegistrationCodesListParams>(DEFAULT_PARAMS);

    const { data, isFetching, error, refetch } = useRegistrationCodes(params);
    const { data: statsData, isLoading: isLoadingStats, isError: isStatsError } = useRegistrationCodesStats();

    const generateMin = data?.config?.generate_min ?? 1;
    const generateMax = data?.config?.generate_max ?? 10000;

    const [generateModalOpened, setGenerateModalOpened] = useState(false);
    const [generateCount, setGenerateCount] = useState(generateMin);
    const [generateGroupIds, setGenerateGroupIds] = useState<string[]>([]);

    // Table sorting state
    const [sorting, setSorting] = useState<SortingState>([
        { id: DEFAULT_PARAMS.sort!, desc: DEFAULT_PARAMS.sortDirection === 'desc' },
    ]);

    const groupOptions = (groupsData?.groups ?? []).map(g => ({
        value: String(g.id),
        label: g.name,
    }));

    // Redirect if no read permission
    useEffect(() => {
        if (!isAuthLoading && !canReadRegistrationCodes) {
            router.push(ROUTES.NO_ACCESS);
        }
    }, [isAuthLoading, canReadRegistrationCodes, router]);

    // Handle sorting change — applied immediately like users
    const handleSortingChange = useCallback<OnChangeFn<SortingState>>((updaterOrValue) => {
        const newSorting = typeof updaterOrValue === 'function' ? updaterOrValue(sorting) : updaterOrValue;
        setSorting(newSorting);
        if (newSorting.length > 0) {
            const s = newSorting[0];
            setParams(prev => ({
                ...prev,
                sort: s.id as IRegistrationCodesListParams['sort'],
                sortDirection: s.desc ? 'desc' : 'asc',
                page: 1,
            }));
        }
    }, [sorting]);

    const handleSearch = useCallback((search: string) => {
        setFilterParams(prev => ({ ...prev, search, page: 1 }));
    }, []);

    const handleClearSearch = useCallback(() => {
        setFilterParams(prev => ({ ...prev, search: '', page: 1 }));
    }, []);

    const handlePageChange = useCallback((page: number) => {
        setParams(prev => ({ ...prev, page }));
    }, []);

    const handlePageSizeChange = useCallback((pageSize: string | null) => {
        if (pageSize) {
            setFilterParams(prev => ({ ...prev, pageSize: parseInt(pageSize, 10), page: 1 }));
        }
    }, []);

    const handleApplyFilters = useCallback(() => {
        setParams({ ...filterParams, page: 1 });
    }, [filterParams]);

    const handleResetFilters = useCallback(() => {
        setFilterParams(DEFAULT_PARAMS);
        setParams(DEFAULT_PARAMS);
    }, []);

    const handleExportCsv = useCallback(() => {
        exportCodes.mutate(
            { search: params.search, id_groups: params.id_groups, status: params.status },
            {
                onSuccess: (blob) => {
                    const filename = generateExportFilename('registration_codes', 'csv');
                    downloadBlobFile(blob, filename);
                    notifications.show({ title: 'Export Successful', message: `"${filename}" downloaded`, color: 'green' });
                },
            }
        );
    }, [exportCodes, params.search, params.id_groups, params.status]);

    const handleCloseGenerate = useCallback(() => {
        setGenerateModalOpened(false);
        setGenerateCount(generateMin);
        setGenerateGroupIds([]);
    }, [generateMin]);

    const handleGenerate = useCallback(() => {
        if (generateGroupIds.length === 0) return;
        generateCodes.mutate(
            {
                count: generateCount,
                group_ids: generateGroupIds.map(Number),
            },
            { onSuccess: handleCloseGenerate }
        );
    }, [generateCodes, generateCount, generateGroupIds, handleCloseGenerate]);

    const columns = useMemo<ColumnDef<IRegistrationCode>[]>(() => [
        {
            accessorKey: 'code',
            header: () => <span className={tableStyles.colHeader}>Code</span>,
            cell: ({ row }) => (
                <span className={tableStyles.monoCell}>{row.original.code}</span>
            ),
        },
        {
            accessorKey: 'group_name',
            header: () => <span className={tableStyles.colHeader}>Groups</span>,
            cell: ({ row }) => {
                const names = row.original.group_names?.length
                    ? row.original.group_names
                    : (row.original.group_name ? [row.original.group_name] : []);
                if (names.length === 0) return <Text size="xs" c="dimmed">—</Text>;
                return (
                    <Group gap={4} wrap="wrap">
                        {names.map((name, i) => (
                            <Badge key={`${row.original.code}-${name}-${i}`} variant="light" color="blue" size="sm" radius="sm">{name}</Badge>
                        ))}
                    </Group>
                );
            },
        },
        {
            accessorKey: 'is_consumed',
            header: () => <span className={tableStyles.colHeader}>Status</span>,
            cell: ({ row }) => (
                <Badge variant="light" color={row.original.is_consumed ? 'gray' : 'green'} size="sm" radius="sm">
                    {row.original.is_consumed ? 'Used' : 'Available'}
                </Badge>
            ),
        },
        {
            accessorKey: 'created_at',
            header: ({ column }) => <SortHeader label="Created" column={column} />,
            cell: ({ row }) => (
                <Text size="sm" c="dimmed">{formatTimestamp(row.original.created_at)}</Text>
            ),
            enableSorting: true,
        },
        {
            accessorKey: 'consumed_at',
            header: ({ column }) => <SortHeader label="Consumed" column={column} />,
            cell: ({ row }) => (
                row.original.consumed_at
                    ? <Text size="sm" c="dimmed">{formatTimestamp(row.original.consumed_at)}</Text>
                    : <Text size="sm" c="dimmed">—</Text>
            ),
            enableSorting: true,
        },
        {
            accessorKey: 'user_email',
            header: () => <span className={tableStyles.colHeader}>Registered User</span>,
            cell: ({ row }) => (
                row.original.user_email
                    ? <Text size="sm">{row.original.user_email}</Text>
                    : <Text size="sm" c="dimmed">—</Text>
            ),
        },
    ], []);

    // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table's useReactTable returns non-memoizable functions by design; React Compiler intentionally skips memoizing here
    const table = useReactTable({
        data: data?.codes ?? [],
        columns,
        getCoreRowModel: getCoreRowModel(),
        manualSorting: true,
        manualPagination: true,
        state: { sorting },
        onSortingChange: handleSortingChange,
        enableSortingRemoval: false,
    });

    if (isAuthLoading) {
        return null;
    }

    if (!canReadRegistrationCodes) {
        return null;
    }

    if (error) {
        return (
            <Card>
                <Text c="red" ta="center">Failed to load registration codes. Please try again.</Text>
            </Card>
        );
    }

    return (
        <>
            <div>
                <Stack gap="md">
                    <PageHeader
                        title="Registration Codes"
                        subtitle="Manage invitation codes required for user registration when open registration is disabled"
                        badge={data?.pagination.totalCount}
                        badgeLoading={data === undefined && isFetching}
                        badgeAriaLabel="codes"
                    >
                        {canReadRegistrationCodes && (
                            <Button
                                variant="light"
                                leftSection={<IconDownload size={16} />}
                                onClick={handleExportCsv}
                                loading={exportCodes.isPending}
                            >
                                Export CSV
                            </Button>
                        )}
                        {canCreateRegistrationCodes && (
                            <Button
                                leftSection={<IconSparkles size={16} />}
                                onClick={() => setGenerateModalOpened(true)}
                            >
                                Generate Codes
                            </Button>
                        )}
                    </PageHeader>

                    <StatusTiles
                        noun="codes"
                        tiles={[
                            { key: undefined, label: 'Total codes', count: statsData?.total, color: 'blue', icon: IconTicket },
                            { key: 'available', label: 'Available', count: statsData?.available, color: 'green', icon: IconCircleCheck },
                            { key: 'used', label: 'Used', count: statsData?.used, color: 'gray', icon: IconCircleDashed },
                        ]}
                        isLoading={isLoadingStats}
                        isError={isStatsError}
                        activeKey={params.status}
                        cols={{ base: 2, xs: 3 }}
                    />

                    {/* Filters */}
                    <Card withBorder p="md">
                        <Group gap="md" align="flex-end" justify="space-between">
                            <Group gap="md" style={{ flex: 1 }}>
                                <TextInput aria-label="Search codes"
                                    placeholder="Search codes..."
                                    leftSection={<IconSearch size={16} />}
                                    rightSection={
                                        filterParams.search ? (
                                            <ActionIcon aria-label="Clear search" variant="subtle" color="gray" size="sm" onClick={handleClearSearch}>
                                                <IconX size={14} />
                                            </ActionIcon>
                                        ) : null
                                    }
                                    value={filterParams.search ?? ''}
                                    onChange={e => handleSearch(e.currentTarget.value)}
                                    style={{ flex: 1 }}
                                />
                                <Select aria-label="Filter by group"
                                    placeholder="Filter by group"
                                    data={groupOptions}
                                    value={filterParams.id_groups ? String(filterParams.id_groups) : null}
                                    onChange={v => setFilterParams(p => ({ ...p, id_groups: v ? Number(v) : undefined, page: 1 }))}
                                    clearable
                                    searchable
                                    w={180}
                                />
                                <Select aria-label="Filter by status"
                                    placeholder="Filter by status"
                                    data={[
                                        { value: 'available', label: 'Available' },
                                        { value: 'used', label: 'Used' },
                                    ]}
                                    value={filterParams.status ?? null}
                                    onChange={v => setFilterParams(p => ({ ...p, status: (v as IRegistrationCodesListParams['status']) ?? undefined, page: 1 }))}
                                    clearable
                                    w={150}
                                />
                            </Group>
                            <Group justify="flex-end" gap="md" align="flex-end">
                                <Select
                                    label="Rows per page"
                                    value={filterParams.pageSize?.toString() ?? '20'}
                                    onChange={handlePageSizeChange}
                                    data={[
                                        { value: '10', label: '10' },
                                        { value: '20', label: '20' },
                                        { value: '50', label: '50' },
                                        { value: '100', label: '100' },
                                    ]}
                                    withCheckIcon={false}
                                    allowDeselect={false}
                                    w={110}
                                />

                                <FilterActions
                                    onApply={handleApplyFilters}
                                    onReset={handleResetFilters}
                                    onRefresh={refetch}
                                    isApplyDisabled={sameFilterValues(filterParams, params)}
                                />
                            </Group>
                        </Group>
                    </Card>

                    {/* Table */}
                    <div className={tableStyles.tableWrapper}>

                        <Box className={tableStyles.tableScrollContainer}>
                            <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
                                <TableThead>
                                    {table.getHeaderGroups().map(headerGroup => (
                                        <TableTr key={headerGroup.id}>
                                            {headerGroup.headers.map(header => (
                                                <TableTh key={header.id} aria-sort={ariaSort(header.column)} className={tableStyles.tableHeader}>
                                                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                                                </TableTh>
                                            ))}
                                        </TableTr>
                                    ))}
                                </TableThead>
                                <TableTbody>
                                  {/* First load: placeholder rows in the table's shape; a reload keeps the current rows. */}
                                  {data === undefined && isFetching && <AdminTableSkeletonRows columns={table.getVisibleLeafColumns().length} />}
                                    {table.getRowModel().rows.map(row => (
                                        <TableTr key={row.id}>
                                            {row.getVisibleCells().map(cell => (
                                                <TableTd key={cell.id} className={tableStyles.tableCell}>
                                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                </TableTd>
                                            ))}
                                        </TableTr>
                                    ))}
                                </TableTbody>
                            </Table>
                        </Box>

                        {data !== undefined && (!data?.codes || data.codes.length === 0) && (
                            <EmptyState
                                title="No registration codes"
                                description={
                                    params.search || params.id_groups || params.status
                                        ? 'Try adjusting your filters'
                                        : 'Generate codes to allow users to register with an invitation'
                                }
                            />
                        )}

                        {/* Footer — always visible when data is loaded. */}
                        {data?.pagination && (
                            <AdminTableFooter
                                totalCount={data.pagination.totalCount}
                                itemLabel="codes"
                                pagination={{
                                    page: data.pagination.page,
                                    pageSize: data.pagination.pageSize,
                                    totalPages: data.pagination.totalPages,
                                    onPageChange: handlePageChange,
                                }}
                            />
                        )}
                    </div>
                </Stack>
            </div>

            {/* Generate codes modal */}
            <ModalWrapper
                opened={generateModalOpened}
                onClose={handleCloseGenerate}
                title="Generate Registration Codes"
                size="sm"
                onSave={handleGenerate}
                onCancel={handleCloseGenerate}
                saveLabel={`Generate ${generateCount} code${generateCount !== 1 ? 's' : ''}`}
                isLoading={generateCodes.isPending}
                disabled={generateGroupIds.length === 0 || generateCount < 1}
            >
                <Stack gap="md">
                    <NumberInput
                        label="Number of codes"
                        description={`How many codes to generate (max ${generateMax.toLocaleString()}) in a single request`}
                        value={generateCount}
                        onChange={(v) => setGenerateCount(typeof v === 'number' ? v : generateMin)}
                        min={generateMin}
                        max={generateMax}
                        required
                    />
                    <MultiSelect
                        label="Groups"
                        description="Every generated code grants all selected groups"
                        placeholder={generateGroupIds.length === 0 ? 'Select one or more groups' : undefined}
                        data={groupOptions}
                        value={generateGroupIds}
                        onChange={setGenerateGroupIds}
                        searchable
                        clearable
                        required
                    />
                </Stack>
            </ModalWrapper>

        </>
    );
}
