/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useCallback, useMemo, useState } from 'react';
import { getCoreRowModel, useReactTable, type ColumnDef, type OnChangeFn, type SortingState } from '@tanstack/react-table';
import {
    ActionIcon,
    Badge,
    Box,
    Button,
    Checkbox,
    Group,
    Menu,
    Select,
    Stack,
    Text,
    TextInput,
    Tooltip,
    VisuallyHidden,
} from '@mantine/core';
import {
    IconDots,
    IconEdit,
    IconFileExport,
    IconFileImport,
    IconFlask,
    IconHistory,
    IconListDetails,
    IconPlayerPause,
    IconPlayerPlay,
    IconPlus,
    IconTrash,
    IconX,
} from '@tabler/icons-react';
import {
    useActions,
    useExportActions,
    usePauseAction,
    useRestoreAction,
} from '../../../../../hooks/useActions';
import { ActionBundleImportModal } from '../action-bundles/ActionBundleImportModal';
import type { IActionsListParams, IActionDetails } from '../../../../../types/responses/admin/actions.types';
import { DeleteActionModal } from '../delete-action-modal/DeleteActionModal';
import { ActionFormModal } from '../action-form-modal/ActionFormModal';
import { ActionDryRunModal } from '../action-dry-run';
import { ActionVersionsModal } from '../action-versions';
import { ActionTriggerLogsModal } from '../action-trigger-logs';
import { ActionOverdueResumeDialog } from '../action-state/ActionOverdueResumeDialog';
import { useResumeActionFromList } from '../action-state/useResumeActionFromList';
import { useDataTables } from '../../../../../hooks/useData';
import { useLookupsByType } from '../../../../../hooks/useLookups';
import { appliedFilterCount, FilterActions, FilterCard, FilterToggleButton, sameFilterValues } from '../../../shared/common/FilterControls';
import { EmptyState } from '../../../shared/common/EmptyState';
import { PageHeader } from '../../../shared/common/PageHeader';
import { AdminDataTable, SortHeader, adminTableClasses as tableStyles } from '../../shared/admin-table';
import { useAdminColumnVisibility } from '../../../../store/adminTableColumns.store';
import {
    DeletedBadge,
    DELETED_ROW_STYLE,
    RestoreActionIcon,
    ShowDeletedSwitch,
} from '../../shared/deleted-items';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import { deletedFilterFor, isMarkedDeleted } from '../../../../../utils/deleted.utils';
import { ARMS_HIDDEN_EXPLANATION, ARMS_HIDDEN_TEXT } from '../../../../../utils/api-error-texts';
import { formatAdminDateTimeFull } from '../../../../../utils/date-time.utils';
import { actionTriggerWords, actionUsesDataTable } from './action-trigger-words';

export function ActionsPage() {
    const [filterParams, setFilterParams] = useState<IActionsListParams>({
        page: 1,
        pageSize: 20,
        search: '',
        sort: 'name',
        sortDirection: 'asc',
        triggerTypeId: undefined,
        dataTableId: undefined,
    });
    const [showDeleted, setShowDeleted] = useState(false);
    const [params, setParams] = useState<IActionsListParams>({
        ...filterParams,
        deleted: deletedFilterFor(showDeleted),
    });

    const { data, isFetching, refetch } = useActions(params);
    const hasAppliedFilters =
        !!params.search || !!params.triggerTypeId || !!params.dataTableId || showDeleted;
    const triggerTypes = useLookupsByType('actionTriggerTypes');
    const { data: dataTablesData } = useDataTables();

    const { permissionChecker } = useAuthUser();
    const canCreate = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_ACTION_CREATE) ?? false;
    const mayDelete = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_ACTION_DELETE) ?? false;
    const mayUpdate = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_ACTION_UPDATE) ?? false;
    const canSeeArms = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_ACTION_ARMS_READ) ?? false;

    const pauseMutation = usePauseAction();
    const restoreMutation = useRestoreAction();
    const { resume, overduePrompt, clearOverduePrompt } = useResumeActionFromList();

    const [createOpen, setCreateOpen] = useState(false);
    const [editAction, setEditAction] = useState<IActionDetails | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<IActionDetails | null>(null);
    const [dryRunTarget, setDryRunTarget] = useState<IActionDetails | null>(null);
    const [versionsTarget, setVersionsTarget] = useState<IActionDetails | null>(null);
    const [triggerLogTarget, setTriggerLogTarget] = useState<IActionDetails | null>(null);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [importOpen, setImportOpen] = useState(false);
    const exportMutation = useExportActions();

    const toggleSelected = useCallback((actionId: number) => {
        setSelectedIds((current) => (current.includes(actionId) ? current.filter((id) => id !== actionId) : [...current, actionId]));
    }, []);

    const handleShowDeletedChange = useCallback((checked: boolean) => {
        setShowDeleted(checked);
        const deleted = deletedFilterFor(checked);
        // Part of the draft: the list changes on Apply Filters, like every other filter.
        setFilterParams((prev) => ({ ...prev, page: 1, deleted }));
    }, []);

    const handleSearch = useCallback((value: string) => {
        setFilterParams((prev) => ({ ...prev, search: value, page: 1 }));
    }, []);

    const handleApplyFilters = useCallback(() => {
        setParams({ ...filterParams, page: 1, deleted: deletedFilterFor(showDeleted) });
    }, [filterParams, showDeleted]);

    const handleResetFilters = useCallback(() => {
        const defaultParams: IActionsListParams = {
            page: 1,
            pageSize: 20,
            search: '',
            sort: 'name',
            sortDirection: 'asc',
            triggerTypeId: undefined,
            dataTableId: undefined,
            deleted: deletedFilterFor(false),
        };
        // Reset clears "Show deleted" too, as on Groups and Roles.
        setShowDeleted(false);
        setFilterParams(defaultParams);
        setParams(defaultParams);
    }, []);

    const clearSearch = useCallback(() => handleSearch(''), [handleSearch]);

    const triggerOptions = useMemo(
        () =>
            triggerTypes.map((t) => ({
                value: String(t.id),
                label: t.lookupValue || t.lookupCode,
            })),
        [triggerTypes],
    );

    const dataTableOptions = useMemo(
        () =>
            dataTablesData?.dataTables?.map((dt) => ({
                value: String(dt.id),
                label: dt.displayName || dt.name,
            })) ?? [],
        [dataTablesData],
    );

    const rowMayUpdate = useCallback(
        (action: IActionDetails) => mayUpdate && action.can_update !== false && !isMarkedDeleted(action),
        [mayUpdate],
    );

    const rowMayDelete = useCallback(
        (action: IActionDetails) => mayDelete && action.can_delete !== false && !isMarkedDeleted(action),
        [mayDelete],
    );

    const rowMayRestore = useCallback(
        (action: IActionDetails) => mayDelete && action.can_delete !== false && isMarkedDeleted(action),
        [mayDelete],
    );

    const contentSummary = useCallback(
        (action: IActionDetails) => {
            if (action.randomized && !canSeeArms) {
                return ARMS_HIDDEN_TEXT;
            }
            if (typeof action.randomization_summary === 'string' && action.randomization_summary !== '') {
                return action.randomization_summary;
            }
            return '—';
        },
        [canSeeArms],
    );


    const handleRestore = useCallback(
        (actionId: number) => {
            void restoreMutation.mutateAsync(actionId).catch(() => undefined);
        },
        [restoreMutation],
    );

    const columns = useMemo<ColumnDef<IActionDetails>[]>(
        () => [
            {
                id: 'select',
                meta: { label: 'Select for export', width: 36 },
                enableHiding: false,
                enableSorting: false,
                header: () => <VisuallyHidden>Select for export</VisuallyHidden>,
                cell: ({ row }) =>
                    isMarkedDeleted(row.original) ? null : (
                        <Checkbox
                            size="xs"
                            aria-label={`Select ${row.original.name}`}
                            checked={selectedIds.includes(row.original.id)}
                            onChange={() => toggleSelected(row.original.id)}
                        />
                    ),
            },
            {
                accessorKey: 'name',
                meta: { label: 'Name', pinned: true },
                enableHiding: false,
                header: ({ column }) => <SortHeader label="Name" column={column} />,
                cell: ({ row }) => (
                    <Group gap={6} wrap="nowrap">
                        <Text size="sm" fw={600} truncate>
                            {row.original.name}
                        </Text>
                        {isMarkedDeleted(row.original) && row.original.deleted_at && (
                            <DeletedBadge deletedAt={row.original.deleted_at} />
                        )}
                    </Group>
                ),
            },
            {
                id: 'trigger',
                meta: { label: 'Trigger', width: 140 },
                header: () => <span className={tableStyles.colHeader}>Trigger</span>,
                cell: ({ row }) => <Text size="sm">{actionTriggerWords(row.original)}</Text>,
            },
            {
                id: 'table',
                meta: { label: 'Table', width: 140 },
                header: () => <span className={tableStyles.colHeader}>Table</span>,
                cell: ({ row }) => {
                    const action = row.original;
                    const name = actionUsesDataTable(action)
                        ? action.data_table?.displayName || action.data_table?.name
                        : undefined;
                    return (
                        <Text size="sm" truncate>
                            {name || '—'}
                        </Text>
                    );
                },
            },
            {
                id: 'version',
                meta: { label: 'Version', width: 90 },
                header: () => <span className={tableStyles.colHeader}>Version</span>,
                cell: ({ row }) => <Text size="sm">{row.original.version ?? '—'}</Text>,
            },
            {
                id: 'status',
                meta: { label: 'Status', width: 190 },
                header: () => <span className={tableStyles.colHeader}>Status</span>,
                cell: ({ row }) => {
                    const action = row.original;
                    return (
                        <Group gap={4}>
                            {action.paused_at && (
                                <Tooltip label={`Paused since ${formatAdminDateTimeFull(action.paused_at)}`} withArrow>
                                    <Badge size="sm" color="yellow" variant="light">
                                        Paused
                                    </Badge>
                                </Tooltip>
                            )}
                            {action.randomized && (
                                <Badge size="sm" color="violet" variant="light">
                                    Randomized
                                </Badge>
                            )}
                            {isMarkedDeleted(action) && (
                                <Badge size="sm" color="gray" variant="light">
                                    Deleted
                                </Badge>
                            )}
                        </Group>
                    );
                },
            },
            {
                id: 'content',
                meta: { label: 'Content', width: 200 },
                header: () => <span className={tableStyles.colHeader}>Content</span>,
                cell: ({ row }) => {
                    const action = row.original;
                    const editBlinded = action.randomized === true && !canSeeArms;
                    return (
                        <Tooltip
                            label={editBlinded ? ARMS_HIDDEN_EXPLANATION : contentSummary(action)}
                            withArrow
                            multiline
                            maw={320}
                        >
                            <Text size="sm" lineClamp={1}>
                                {contentSummary(action)}
                            </Text>
                        </Tooltip>
                    );
                },
            },
            {
                id: 'actions',
                meta: { width: 130 },
                header: () => <span className={tableStyles.colHeader}>Actions</span>,
                cell: ({ row }) => {
                    const action = row.original;
                    const deleted = isMarkedDeleted(action);
                    const editBlinded = action.randomized === true && !canSeeArms;
                    const canEdit = !deleted && mayUpdate && action.can_update !== false;
                    return (
                        // The order of every admin list (DESIGN.md): view, edit, history inline; the rest in the menu,
                        // delete last and red. An empty slot keeps the icons of all rows in line.
                        <Group gap={2} wrap="nowrap" justify="flex-end" className={tableStyles.actionsCell}>
                            <Tooltip label="Trigger log" withArrow>
                                <ActionIcon
                                    variant="subtle"
                                    color="gray"
                                    size="sm"
                                    aria-label={`Trigger log of ${action.name}`}
                                    onClick={() => setTriggerLogTarget(action)}
                                >
                                    <IconListDetails size={16} />
                                </ActionIcon>
                            </Tooltip>
                            {canEdit ? (
                                <Tooltip
                                    label={editBlinded ? ARMS_HIDDEN_EXPLANATION : 'Edit action'}
                                    withArrow
                                    multiline
                                    maw={280}
                                >
                                    <ActionIcon
                                        variant="subtle"
                                        color="gray"
                                        size="sm"
                                        aria-label={`Edit ${action.name}`}
                                        disabled={editBlinded}
                                        onClick={() => !editBlinded && setEditAction(action)}
                                    >
                                        <IconEdit size={16} />
                                    </ActionIcon>
                                </Tooltip>
                            ) : (
                                <Box w={22} aria-hidden />
                            )}
                            <Tooltip label="Versions" withArrow>
                                <ActionIcon
                                    variant="subtle"
                                    color="gray"
                                    size="sm"
                                    aria-label={`Versions of ${action.name}`}
                                    onClick={() => setVersionsTarget(action)}
                                >
                                    <IconHistory size={16} />
                                </ActionIcon>
                            </Tooltip>
                            {rowMayRestore(action) ? (
                                <RestoreActionIcon
                                    itemLabel="action"
                                    loading={restoreMutation.isPending}
                                    onRestore={() => handleRestore(action.id)}
                                />
                            ) : deleted ? (
                                <Box w={22} aria-hidden />
                            ) : (
                                <Menu shadow="md" width={200} position="bottom-end" withArrow>
                                    <Menu.Target>
                                        <ActionIcon
                                            variant="subtle"
                                            color="gray"
                                            size="sm"
                                            aria-label={`More actions for ${action.name}`}
                                        >
                                            <IconDots size={16} />
                                        </ActionIcon>
                                    </Menu.Target>
                                    <Menu.Dropdown>
                                        <Menu.Item
                                            leftSection={<IconFlask size={14} />}
                                            onClick={() => setDryRunTarget(action)}
                                        >
                                            Dry run
                                        </Menu.Item>
                                        {rowMayUpdate(action) &&
                                            (action.paused_at ? (
                                                <Menu.Item
                                                    leftSection={<IconPlayerPlay size={14} />}
                                                    onClick={() => void resume(action.id)}
                                                >
                                                    Resume action
                                                </Menu.Item>
                                            ) : (
                                                <Menu.Item
                                                    leftSection={<IconPlayerPause size={14} />}
                                                    onClick={() => pauseMutation.mutate(action.id)}
                                                >
                                                    Pause action
                                                </Menu.Item>
                                            ))}
                                        {rowMayDelete(action) && (
                                            <>
                                                <Menu.Divider />
                                                <Menu.Item
                                                    leftSection={<IconTrash size={14} />}
                                                    color="red"
                                                    onClick={() => setDeleteTarget(action)}
                                                >
                                                    Delete action
                                                </Menu.Item>
                                            </>
                                        )}
                                    </Menu.Dropdown>
                                </Menu>
                            )}
                        </Group>
                    );
                },
            },
        ],
        [
            canSeeArms,
            contentSummary,
            mayUpdate,
            pauseMutation,
            resume,
            restoreMutation.isPending,
            rowMayDelete,
            rowMayRestore,
            rowMayUpdate,
            handleRestore,
            selectedIds,
            toggleSelected,
        ],
    );

    const sorting = useMemo<SortingState>(
        () => [{ id: params.sort ?? 'name', desc: params.sortDirection === 'desc' }],
        [params.sort, params.sortDirection],
    );
    const handleSortingChange = useCallback<OnChangeFn<SortingState>>(
        (updater) => {
            const next = typeof updater === 'function' ? updater(sorting) : updater;
            if (next.length === 0) return;
            setParams((prev) => ({
                ...prev,
                sort: next[0].id as IActionsListParams['sort'],
                sortDirection: next[0].desc ? 'desc' : 'asc',
                page: 1,
            }));
        },
        [sorting],
    );

    const { columnVisibility, onColumnVisibilityChange, defaultColumnVisibility } = useAdminColumnVisibility('actions', ['version']);
    // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table's useReactTable returns non-memoizable functions by design; React Compiler intentionally skips memoizing here
    const table = useReactTable({
        data: data?.actions ?? [],
        columns,
        getCoreRowModel: getCoreRowModel(),
        manualSorting: true,
        manualPagination: true,
        state: { sorting, columnVisibility },
        onSortingChange: handleSortingChange,
        onColumnVisibilityChange,
        initialState: { columnVisibility: defaultColumnVisibility },
        enableSortingRemoval: false,
    });

    return (
        <div>
            <Stack gap="md">
                <PageHeader
                    title="Actions"
                    subtitle="Manage and monitor actions"
                    badge={data?.pagination?.totalCount}
                    badgeLoading={data === undefined && isFetching}
                    badgeAriaLabel="actions"
                >
                    <FilterToggleButton screenId="actions" appliedCount={appliedFilterCount(params, {})} />
                    <Button
                        variant="default"
                        leftSection={<IconFileExport size={16} />}
                        onClick={() => exportMutation.mutate(selectedIds)}
                        disabled={selectedIds.length === 0}
                        loading={exportMutation.isPending}
                    >
                        {selectedIds.length > 0 ? `Export ${selectedIds.length} selected` : 'Export selected'}
                    </Button>
                    {canCreate && (
                        <Button variant="default" leftSection={<IconFileImport size={16} />} onClick={() => setImportOpen(true)}>
                            Import
                        </Button>
                    )}
                    {canCreate && (
                        <Button leftSection={<IconPlus size={16} />} onClick={() => setCreateOpen(true)}>
                            New action
                        </Button>
                    )}
                </PageHeader>

                <FilterCard
                    screenId="actions"
                    actions={
                        <FilterActions
                            onApply={handleApplyFilters}
                            onReset={handleResetFilters}
                            onRefresh={() => refetch()}
                            isApplyDisabled={sameFilterValues(filterParams, params) && showDeleted === (params.deleted === 'include')}
                        />
                    }
                >
                    <TextInput
                        label="Search actions"
                        value={filterParams.search || ''}
                        onChange={(e) => handleSearch(e.currentTarget.value)}
                        placeholder="Search actions"
                        style={{ flex: '1 1 280px' }}
                        rightSection={
                            filterParams.search ? (
                                <ActionIcon
                                    aria-label="Clear search"
                                    variant="subtle"
                                    color="gray"
                                    size="sm"
                                    onClick={clearSearch}
                                >
                                    <IconX size={14} />
                                </ActionIcon>
                            ) : null
                        }
                    />
                    <Select
                        label="Trigger"
                        placeholder="All triggers"
                        data={triggerOptions}
                        value={filterParams.triggerTypeId ? String(filterParams.triggerTypeId) : null}
                        onChange={(value) =>
                            setFilterParams((prev) => ({
                                ...prev,
                                triggerTypeId: value || undefined,
                                page: 1,
                            }))
                        }
                        clearable
                        w={160}
                    />
                    <Select
                        label="Data table"
                        placeholder="All tables"
                        data={dataTableOptions}
                        value={filterParams.dataTableId ? String(filterParams.dataTableId) : null}
                        onChange={(value) =>
                            setFilterParams((prev) => ({
                                ...prev,
                                dataTableId: value || undefined,
                                page: 1,
                            }))
                        }
                        clearable
                        w={160}
                    />
                    {mayDelete && (
                        <ShowDeletedSwitch
                            checked={showDeleted}
                            onChange={handleShowDeletedChange}
                            itemsLabel="actions"
                            label="Deleted"
                        />
                    )}
                    <Select
                        label="Rows per page"
                        value={String(filterParams.pageSize ?? 20)}
                        onChange={(value) =>
                            setFilterParams((prev) => ({ ...prev, pageSize: Number(value ?? 20), page: 1 }))
                        }
                        data={['10', '20', '50', '100']}
                        withCheckIcon={false}
                        allowDeselect={false}
                        w={110}
                    />
                </FilterCard>

                <AdminDataTable
                    table={table}
                    itemLabel="actions"
                    isFirstLoad={data === undefined && isFetching}
                    isEmpty={data !== undefined && data.actions.length === 0}
                    emptyState={
                        <EmptyState
                            title="No actions found"
                            description={
                                hasAppliedFilters
                                    ? 'Try adjusting your search or filter criteria'
                                    : 'Create an action to get started'
                            }
                        />
                    }
                    pagination={
                        data?.pagination
                            ? {
                                  page: params.page ?? 1,
                                  pageSize: params.pageSize ?? 20,
                                  totalPages: data.pagination.totalPages,
                                  totalCount: data.pagination.totalCount,
                                  onPageChange: (page) => setParams((prev) => ({ ...prev, page })),
                              }
                            : undefined
                    }
                    rowStyle={(action) => (isMarkedDeleted(action) ? DELETED_ROW_STYLE : undefined)}
                />

                <ActionFormModal opened={createOpen} onClose={() => setCreateOpen(false)} mode="create" />
                {canCreate && <ActionBundleImportModal opened={importOpen} onClose={() => setImportOpen(false)} />}
                {editAction && (
                    <ActionFormModal
                        opened={!!editAction}
                        onClose={() => setEditAction(null)}
                        mode="edit"
                        actionId={editAction.id}
                    />
                )}
                {deleteTarget && (
                    <DeleteActionModal
                        opened={!!deleteTarget}
                        onClose={() => setDeleteTarget(null)}
                        actionId={deleteTarget.id}
                        actionName={deleteTarget.name}
                    />
                )}
                {dryRunTarget && (
                    <ActionDryRunModal
                        opened={!!dryRunTarget}
                        onClose={() => setDryRunTarget(null)}
                        actionId={dryRunTarget.id}
                        actionName={dryRunTarget.name}
                    />
                )}
                {versionsTarget && (
                    <ActionVersionsModal
                        opened={!!versionsTarget}
                        onClose={() => setVersionsTarget(null)}
                        actionId={versionsTarget.id}
                        actionName={versionsTarget.name}
                    />
                )}
                {triggerLogTarget && (
                    <ActionTriggerLogsModal
                        opened={!!triggerLogTarget}
                        onClose={() => setTriggerLogTarget(null)}
                        actionId={triggerLogTarget.id}
                        actionName={triggerLogTarget.name}
                    />
                )}
                <ActionOverdueResumeDialog
                    opened={overduePrompt !== null}
                    actionId={overduePrompt?.actionId ?? null}
                    overdueCount={overduePrompt?.overdueCount ?? 0}
                    onClose={clearOverduePrompt}
                    onResumed={clearOverduePrompt}
                />
            </Stack>
        </div>
    );
}