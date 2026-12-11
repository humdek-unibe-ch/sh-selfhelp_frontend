/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useCallback, useMemo, useState } from 'react';
import {
    ActionIcon,
    Badge,
    Box,
    Button,
    Card,
    Checkbox,
    Group,
    LoadingOverlay,
    Paper,
    Select,
    Stack,
    Table,
    Text,
    TextInput,
    Tooltip,
    VisuallyHidden,
} from '@mantine/core';
import {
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
import { FilterActions } from '../../../shared/common/FilterControls';
import { EmptyState } from '../../../shared/common/EmptyState';
import { PageHeader } from '../../../shared/common/PageHeader';
import { AdminTableFooter, adminTableClasses as tableStyles } from '../../shared/admin-table';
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

    const applyShowDeleted = useCallback((checked: boolean) => {
        setShowDeleted(checked);
        const deleted = deletedFilterFor(checked);
        setFilterParams((prev) => ({ ...prev, page: 1, deleted }));
        setParams((prev) => ({ ...prev, page: 1, deleted }));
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
            deleted: deletedFilterFor(showDeleted),
        };
        setFilterParams(defaultParams);
        setParams(defaultParams);
    }, [showDeleted]);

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

    const formatPausedAt = (iso: string) => new Date(iso).toLocaleString();

    const handleRestore = useCallback(
        (actionId: number) => {
            void restoreMutation.mutateAsync(actionId).catch(() => undefined);
        },
        [restoreMutation],
    );

    const rows = useMemo(() => {
        if (!data) return null;
        return data.actions.map((action) => {
            const deleted = isMarkedDeleted(action);
            const editBlinded = action.randomized === true && !canSeeArms;
            const showTable = actionUsesDataTable(action);
            return (
                <Table.Tr key={action.id} style={deleted ? DELETED_ROW_STYLE : undefined}>
                    <Table.Td className={tableStyles.tableCell} style={{ width: 36 }}>
                        {!deleted ? (
                            <Checkbox
                                size="xs"
                                aria-label={`Select ${action.name}`}
                                checked={selectedIds.includes(action.id)}
                                onChange={() => toggleSelected(action.id)}
                            />
                        ) : null}
                    </Table.Td>
                    <Table.Td className={tableStyles.tableCell}>
                        <Group gap={6} wrap="nowrap">
                            <Text size="sm">{action.name}</Text>
                            {deleted && action.deleted_at && <DeletedBadge deletedAt={action.deleted_at} />}
                        </Group>
                    </Table.Td>
                    <Table.Td className={tableStyles.tableCell}>{actionTriggerWords(action)}</Table.Td>
                    <Table.Td className={tableStyles.tableCell}>
                        {showTable ? action.data_table?.displayName || action.data_table?.name || '—' : '—'}
                    </Table.Td>
                    <Table.Td className={tableStyles.tableCell}>
                        <Text size="sm">{action.version ?? '—'}</Text>
                    </Table.Td>
                    <Table.Td className={tableStyles.tableCell}>
                        <Group gap={4}>
                            {action.paused_at && (
                                <Tooltip label={`Paused since ${formatPausedAt(action.paused_at)}`} withArrow>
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
                            {deleted && (
                                <Badge size="sm" color="gray" variant="light">
                                    Deleted
                                </Badge>
                            )}
                        </Group>
                    </Table.Td>
                    <Table.Td className={tableStyles.tableCell}>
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
                    </Table.Td>
                    <Table.Td className={tableStyles.tableCell}>
                        <Group gap={2} wrap="nowrap" justify="flex-end" className={tableStyles.actionsCell}>
                            <Tooltip label="Dry run" withArrow>
                                <ActionIcon
                                    variant="subtle"
                                    color="gray"
                                    size="sm"
                                    aria-label="Dry run"
                                    onClick={() => setDryRunTarget(action)}
                                >
                                    <IconFlask size={16} />
                                </ActionIcon>
                            </Tooltip>
                            <Tooltip label="Versions" withArrow>
                                <ActionIcon
                                    variant="subtle"
                                    color="gray"
                                    size="sm"
                                    aria-label="Versions"
                                    onClick={() => setVersionsTarget(action)}
                                >
                                    <IconHistory size={16} />
                                </ActionIcon>
                            </Tooltip>
                            <Tooltip label="Trigger log" withArrow>
                                <ActionIcon
                                    variant="subtle"
                                    color="gray"
                                    size="sm"
                                    aria-label="Trigger log"
                                    onClick={() => setTriggerLogTarget(action)}
                                >
                                    <IconListDetails size={16} />
                                </ActionIcon>
                            </Tooltip>
                            {!deleted && (
                                <>
                                    {mayUpdate && action.can_update !== false && (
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
                                                aria-label="Edit action"
                                                disabled={editBlinded}
                                                onClick={() => !editBlinded && setEditAction(action)}
                                            >
                                                <IconEdit size={16} />
                                            </ActionIcon>
                                        </Tooltip>
                                    )}
                                    {rowMayUpdate(action) && (
                                        <>
                                            {action.paused_at ? (
                                                <Tooltip label="Resume action" withArrow>
                                                    <ActionIcon
                                                        variant="subtle"
                                                        color="teal"
                                                        size="sm"
                                                        aria-label="Resume action"
                                                        loading={overduePrompt?.actionId === action.id}
                                                        onClick={() => void resume(action.id)}
                                                    >
                                                        <IconPlayerPlay size={16} />
                                                    </ActionIcon>
                                                </Tooltip>
                                            ) : (
                                                <Tooltip label="Pause action" withArrow>
                                                    <ActionIcon
                                                        variant="subtle"
                                                        color="yellow"
                                                        size="sm"
                                                        aria-label="Pause action"
                                                        loading={pauseMutation.isPending}
                                                        onClick={() => pauseMutation.mutate(action.id)}
                                                    >
                                                        <IconPlayerPause size={16} />
                                                    </ActionIcon>
                                                </Tooltip>
                                            )}
                                        </>
                                    )}
                                    {rowMayDelete(action) && (
                                        <Tooltip label="Delete action" withArrow>
                                            <ActionIcon
                                                variant="subtle"
                                                color="red"
                                                size="sm"
                                                aria-label="Delete action"
                                                onClick={() => setDeleteTarget(action)}
                                            >
                                                <IconTrash size={16} />
                                            </ActionIcon>
                                        </Tooltip>
                                    )}
                                </>
                            )}
                            {rowMayRestore(action) && (
                                <RestoreActionIcon
                                    itemLabel="action"
                                    loading={restoreMutation.isPending}
                                    onRestore={() => handleRestore(action.id)}
                                />
                            )}
                        </Group>
                    </Table.Td>
                </Table.Tr>
            );
        });
    }, [
        data,
        canSeeArms,
        contentSummary,
        mayUpdate,
        overduePrompt?.actionId,
        pauseMutation,
        resume,
        restoreMutation.isPending,
        rowMayDelete,
        rowMayRestore,
        rowMayUpdate,
        handleRestore,
        selectedIds,
        toggleSelected,
    ]);

    return (
        <Paper p="md" radius="md">
            <Stack gap="md">
                <PageHeader
                    title="Actions"
                    subtitle="Manage and monitor actions"
                    badge={data?.pagination?.totalCount ?? 0}
                    badgeAriaLabel="actions"
                >
                    <Group gap="sm">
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
                    </Group>
                </PageHeader>

                <Card withBorder p="md">
                    <Stack gap="md">
                        <Group gap="md" align="flex-end" justify="space-between">
                            <Group gap="md" style={{ flex: 1 }} wrap="wrap">
                                <TextInput
                                    aria-label="Search actions"
                                    value={filterParams.search || ''}
                                    onChange={(e) => handleSearch(e.currentTarget.value)}
                                    placeholder="Search actions"
                                    style={{ flex: 1, minWidth: 200 }}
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
                                    aria-label="Filter by trigger"
                                    placeholder="Trigger"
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
                                    w={180}
                                />
                                <Select
                                    aria-label="Filter by data table"
                                    placeholder="Data table"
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
                                    w={180}
                                />
                            </Group>
                            <Group justify="flex-end">
                                <FilterActions
                                    onApply={handleApplyFilters}
                                    onReset={handleResetFilters}
                                    onRefresh={() => refetch()}
                                    isFetching={isFetching}
                                    isApplyDisabled={filterParams === params && showDeleted === (params.deleted === 'include')}
                                />
                            </Group>
                        </Group>
                        {mayDelete && (
                            <ShowDeletedSwitch
                                checked={showDeleted}
                                onChange={applyShowDeleted}
                                itemsLabel="actions"
                            />
                        )}
                    </Stack>
                </Card>

                <Box className={tableStyles.tableWrapper}>
                    <LoadingOverlay
                        visible={isFetching}
                        overlayProps={{ blur: 0, backgroundOpacity: 0.35 }}
                        loaderProps={{ size: 'md' }}
                    />
                    <Box className={tableStyles.tableScrollContainer}>
                        <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th className={tableStyles.tableHeader} style={{ width: 36 }}>
                                        <VisuallyHidden>Select for export</VisuallyHidden>
                                    </Table.Th>
                                    <Table.Th className={tableStyles.tableHeader}>
                                        <span className={tableStyles.colHeader}>Name</span>
                                    </Table.Th>
                                    <Table.Th className={tableStyles.tableHeader}>
                                        <span className={tableStyles.colHeader}>Trigger</span>
                                    </Table.Th>
                                    <Table.Th className={tableStyles.tableHeader}>
                                        <span className={tableStyles.colHeader}>Table</span>
                                    </Table.Th>
                                    <Table.Th className={tableStyles.tableHeader}>
                                        <span className={tableStyles.colHeader}>Version</span>
                                    </Table.Th>
                                    <Table.Th className={tableStyles.tableHeader}>
                                        <span className={tableStyles.colHeader}>Status</span>
                                    </Table.Th>
                                    <Table.Th className={tableStyles.tableHeader}>
                                        <span className={tableStyles.colHeader}>Content</span>
                                    </Table.Th>
                                    <Table.Th className={tableStyles.tableHeader} style={{ width: 160 }}>
                                        <span className={tableStyles.colHeader}>Actions</span>
                                    </Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {data?.actions && data.actions.length > 0 ? (
                                    rows
                                ) : (
                                    <Table.Tr>
                                        <Table.Td colSpan={8} style={{ textAlign: 'center', padding: '60px 20px' }}>
                                            <EmptyState
                                                title={isFetching ? 'Loading actions...' : 'No actions found'}
                                                description={
                                                    isFetching
                                                        ? undefined
                                                        : hasAppliedFilters
                                                          ? 'Try adjusting your search or filter criteria'
                                                          : 'Create an action to get started'
                                                }
                                            />
                                        </Table.Td>
                                    </Table.Tr>
                                )}
                            </Table.Tbody>
                        </Table>
                    </Box>
                    {data?.pagination && (
                        <AdminTableFooter
                            totalCount={data.pagination.totalCount}
                            itemLabel="actions"
                            pagination={{
                                page: params.page ?? 1,
                                pageSize: params.pageSize ?? 20,
                                totalPages: data.pagination.totalPages,
                                onPageChange: (page) => setParams((prev) => ({ ...prev, page })),
                            }}
                        />
                    )}
                </Box>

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
        </Paper>
    );
}