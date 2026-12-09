/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState, useMemo, useCallback } from 'react';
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
  Tooltip,
  Text,
  Stack,
  Button,
  Menu,
  Box} from '@mantine/core';

import {
  IconSearch,
  IconEdit,
  IconTrash,
  IconDots,
  IconPlus,
  IconShield,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import { useGroups, useRestoreGroup } from '../../../../../hooks/useGroups';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import type { IGroupDetails, IGroupsListParams } from '../../../../../types/responses/admin/groups.types';
import { PageHeader } from '../../../shared/common/PageHeader';
import { FilterActions, sameFilterValues } from '../../../shared/common/FilterControls';
import { EmptyState } from '../../../shared/common/EmptyState';
import { AdminTableFooter, AdminTableSkeletonRows, SortHeader, adminTableClasses as tableStyles, ariaSort } from '../../shared/admin-table';
import { GroupMembersModal } from './GroupMembersModal';
import classes from './GroupsList.module.css';
import {
  DeletedBadge,
  DELETED_ROW_STYLE,
  RestoreActionIcon,
  ShowDeletedSwitch,
} from '../../shared/deleted-items';
import { HistoryActionIcon, RevisionHistoryModal } from '../../../shared/history';
import { deletedFilterFor, isMarkedDeleted } from '../../../../../utils/deleted.utils';

interface IGroupsListProps {
  onCreateGroup?: () => void;
  onEditGroup?: (groupId: number) => void;
  onDeleteGroup?: (groupId: number, groupName: string) => void;
  onManageAcls?: (groupId: number, groupName: string) => void;
}

export function GroupsList({
  onCreateGroup,
  onEditGroup,
  onDeleteGroup,
  onManageAcls,
}: IGroupsListProps) {
 // Filter form state (what user is editing)
  const [filterParams, setFilterParams] = useState<IGroupsListParams>({
    page: 1,
    pageSize: 20,
    search: '',
    sort: 'name',
    sortDirection: 'asc',
  });

  // Applied params (what is sent to the API)
  const [params, setParams] = useState<IGroupsListParams>(filterParams);

  // The group whose members are being viewed, or null when the modal is closed.
  const [membersOf, setMembersOf] = useState<{ id: number; name: string } | null>(null);
  const [historyOf, setHistoryOf] = useState<{ id: number; name: string } | null>(null);
  const [showDeleted, setShowDeleted] = useState(false);

  const { permissionChecker } = useAuthUser();
  const canManageAcls = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_GROUP_ACL) ?? false;
  // Write controls only for holders of the right their route needs (rule 4.14). Edit and
  // Delete also need the server's per-group flag (`can_update`, `can_delete`, rule 4.11):
  // a view-only grant on one group draws neither. A missing flag counts as "no".
  const canCreateGroup = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_GROUP_CREATE) ?? false;
  const mayUpdateGroups = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_GROUP_UPDATE) ?? false;
  const mayDeleteGroups = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_GROUP_DELETE) ?? false;
  // The members dialog reads the Users list.
  const canViewMembers = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_USER_READ) ?? false;
  const canReadGroups = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_GROUP_READ) ?? false;

  const restoreGroup = useRestoreGroup();

  // Fetch groups data
  const { data: groupsData, isFetching, refetch, error } = useGroups(params);

  // Table sorting state
  const [sorting, setSorting] = useState<SortingState>([
    { id: params.sort || 'name', desc: params.sortDirection === 'desc' }
  ]);

  // Handle sorting change
  const handleSortingChange = useCallback<OnChangeFn<SortingState>>((updaterOrValue) => {
    const newSorting = typeof updaterOrValue === 'function' 
      ? updaterOrValue(sorting) 
      : updaterOrValue;
    
    setSorting(newSorting);
    
    if (newSorting.length > 0) {
      const sortField = newSorting[0];
      setParams(prev => ({
        ...prev,
        sort: sortField.id as IGroupsListParams['sort'],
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
    setParams(prev => ({
      ...prev,
      search: '',
      page: 1,
    }));
  }, []);

  // Handle page change
  const handlePageChange = useCallback((page: number) => {
    setParams(prev => ({ ...prev, page }));
  }, []);

  // Handle page size change
  const handlePageSizeChange = useCallback((pageSize: string | null) => {
    if (pageSize) {
      setFilterParams(prev => ({
        ...prev,
        pageSize: parseInt(pageSize, 10),
        page: 1,
      }));
    }
  }, []);

    const handleApplyFilters = useCallback(() => {
    setParams({ ...filterParams, page: 1 });
  }, [filterParams]);

  const handleResetFilters = useCallback(() => {
    const defaultParams: IGroupsListParams = {
      page: 1,
      pageSize: 20,
      search: '',
      sort: 'name',
      sortDirection: 'asc',
    };
    setShowDeleted(false);
    setFilterParams(defaultParams);
    setParams(defaultParams);
  }, []);

  const handleShowDeletedChange = useCallback((checked: boolean) => {
    setShowDeleted(checked);
    const deleted = deletedFilterFor(checked);
    const next = (prev: IGroupsListParams) => ({ ...prev, deleted, page: 1 });
    // Part of the draft: the list changes on Apply Filters, like every other filter.
    setFilterParams(next);
  }, []);

  // Define table columns
  const columns = useMemo<ColumnDef<IGroupDetails>[]>(
    () => [
      {
        accessorKey: "id",
        header: () => <span className={tableStyles.colHeader}>ID</span>,
        cell: ({ row }) => (
          <Text size="sm" c="dimmed">
            {row.original.id}
          </Text>
        ),
      },
      {
        accessorKey: "name",
        header: ({ column }) => <SortHeader label="Name" column={column} />,
        cell: ({ row }) => (
          <div className={classes.nameText}>
            <Group gap="xs" wrap="nowrap" align="center">
              <Text size="sm" fw={600} className={classes.groupName}>
                {row.original.name}
              </Text>
              {isMarkedDeleted(row.original) && (
                <DeletedBadge deletedAt={row.original.deleted_at} />
              )}
            </Group>
            {row.original.description && (
              <Text size="xs" c="dimmed" className={classes.groupDescription}>
                {row.original.description}
              </Text>
            )}
          </div>
        ),
        enableSorting: true,
      },
      {
        accessorKey: "users_count",
        header: () => <span className={tableStyles.colHeader}>Users</span>,
        cell: ({ row }) => (
          <Badge size="sm" variant="light" color="blue" radius="sm">
            {row.original.users_count}
          </Badge>
        ),
      },
      {
        accessorKey: "requires2fa",
        header: () => <span className={tableStyles.colHeader}>2FA Required</span>,
        cell: ({ row }) => (
          <Badge
            variant="light"
            color={row.original.requires_2fa ? "orange" : "gray"}
            size="sm"
            radius="sm"
          >
            {row.original.requires_2fa ? "Enabled" : "Disabled"}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: () => <span className={tableStyles.colHeader}>Actions</span>,
        cell: ({ row }) => {
          const group = row.original;
          const markedDeleted = isMarkedDeleted(group);

          if (markedDeleted) {
            return (
              <Group gap={2} wrap="nowrap" className={tableStyles.actionsCell}>
                {canReadGroups && (
                  <HistoryActionIcon itemLabel={group.name} onOpen={() => setHistoryOf({ id: group.id, name: group.name })} />
                )}
                {mayDeleteGroups && group.can_delete !== false && (
                  <RestoreActionIcon
                    itemLabel="group"
                    loading={restoreGroup.isPending}
                    onRestore={() => restoreGroup.mutate(group.id)}
                  />
                )}
              </Group>
            );
          }

          return (
            <Group gap={2} wrap="nowrap" className={tableStyles.actionsCell}>
              {canReadGroups && (
                <HistoryActionIcon itemLabel={group.name} onOpen={() => setHistoryOf({ id: group.id, name: group.name })} />
              )}

              {mayUpdateGroups && group.can_update === true && (
                <Tooltip label="Edit group" withArrow>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    size="sm"
                    aria-label={`Edit ${group.name}`}
                    onClick={() => onEditGroup?.(group.id)}
                  >
                    <IconEdit size={16} />
                  </ActionIcon>
                </Tooltip>
              )}

              {canManageAcls && (
                <Tooltip label="Page access" withArrow>
                  <ActionIcon
                    variant="subtle"
                    size="sm"
                    color="blue"
                    aria-label={`Page access of ${group.name}`}
                    onClick={() => onManageAcls?.(group.id, group.name)}
                  >
                    <IconShield size={16} />
                  </ActionIcon>
                </Tooltip>
              )}

              <Menu shadow="md" width={200} position="bottom-end" withArrow>
                <Menu.Target>
                  <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`More actions for ${group.name}`}>
                    <IconDots size={16} />
                  </ActionIcon>
                </Menu.Target>

                <Menu.Dropdown>
                  <Menu.Item
                    leftSection={<IconUsers size={14} />}
                    disabled={!canViewMembers}
                    onClick={() => setMembersOf({ id: group.id, name: group.name })}
                  >
                    View members
                  </Menu.Item>
                  {mayDeleteGroups && group.can_delete === true && (
                    <>
                      <Menu.Divider />
                      <Menu.Item
                        leftSection={<IconTrash size={14} />}
                        color="red"
                        onClick={() => onDeleteGroup?.(group.id, group.name)}
                      >
                        Delete group
                      </Menu.Item>
                    </>
                  )}
                </Menu.Dropdown>
              </Menu>
            </Group>
          );
        },
      },
    ],
    [
      onEditGroup,
      onDeleteGroup,
      onManageAcls,
      canManageAcls,
      canViewMembers,
      canReadGroups,
      mayUpdateGroups,
      mayDeleteGroups,
      restoreGroup,
    ],
  );

  // Initialize table
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table's useReactTable returns non-memoizable functions by design; React Compiler intentionally skips memoizing here
  const table = useReactTable({
    data: groupsData?.groups || [],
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
          Failed to load groups. Please try again.
        </Text>
      </Card>
    );
  }

  return (
    <div>
      <Stack gap="md">
        {/* Header */}
        <PageHeader
          title="Groups Management"
          subtitle="Manage user groups and their permissions"
          badge={groupsData?.pagination.totalCount}
          badgeLoading={groupsData === undefined && isFetching}
          badgeAriaLabel="groups"
        >
          {canCreateGroup && (
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={onCreateGroup}
            >
              Create Group
            </Button>
          )}
        </PageHeader>

        {/* Filters Card — search + page size on the same row as the actions. */}
        <Card withBorder p="md">
          <Group gap="md" align="flex-end" justify="space-between">
            <Group gap="md" style={{ flex: 1 }}>
              <TextInput aria-label="Search groups"
                placeholder="Search groups..."
                leftSection={<IconSearch size={16} />}
                rightSection={
                  filterParams.search ? (
                    <ActionIcon aria-label="Clear search" variant="subtle" color="gray" size="sm" onClick={handleClearSearch}>
                      <IconX size={14} />
                    </ActionIcon>
                  ) : null
                }
                value={filterParams.search}
                onChange={(e) => handleSearch(e.currentTarget.value)}
                style={{ flex: 1 }}
              />
            </Group>

            <Group justify="flex-end" gap="md" align="flex-end">
              {mayDeleteGroups && (
                <ShowDeletedSwitch
                  checked={showDeleted}
                  onChange={handleShowDeletedChange}
                  itemsLabel="groups"
                  disabled={isFetching}
                />
              )}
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
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableTr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableTh key={header.id} aria-sort={ariaSort(header.column)} className={tableStyles.tableHeader}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                      </TableTh>
                    ))}
                  </TableTr>
                ))}
              </TableThead>
              <TableTbody>
                {/* First load: placeholder rows in the table's shape; a reload keeps the current rows. */}
                {groupsData === undefined && isFetching && <AdminTableSkeletonRows columns={table.getVisibleLeafColumns().length} />}
                {table.getRowModel().rows.map((row) => (
                  <TableTr
                    key={row.id}
                    style={isMarkedDeleted(row.original) ? DELETED_ROW_STYLE : undefined}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableTd key={cell.id} className={tableStyles.tableCell}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableTd>
                    ))}
                  </TableTr>
                ))}
              </TableTbody>
            </Table>
          </Box>

          {/* Empty State */}
          {groupsData !== undefined && (!groupsData?.groups || groupsData.groups.length === 0) && (
            <EmptyState
              title="No groups found"
              description={
                params.search
                  ? "Try adjusting your search criteria"
                  : "Get started by creating your first group"
              }
            />
          )}

          {/* Footer — always visible when data is loaded. */}
          {groupsData?.pagination && (
            <AdminTableFooter
              totalCount={groupsData.pagination.totalCount}
              itemLabel="groups"
              pagination={{
                page: groupsData.pagination.page,
                pageSize: groupsData.pagination.pageSize,
                totalPages: groupsData.pagination.totalPages,
                onPageChange: handlePageChange,
              }}
            />
          )}
        </div>
      </Stack>

      <GroupMembersModal
        opened={membersOf !== null}
        onClose={() => setMembersOf(null)}
        group={membersOf}
      />

      <RevisionHistoryModal
        opened={historyOf !== null}
        onClose={() => setHistoryOf(null)}
        kind="group"
        itemId={historyOf?.id ?? null}
        title={historyOf ? `History · group ${historyOf.name}` : 'History'}
      />
    </div>
  );
}
