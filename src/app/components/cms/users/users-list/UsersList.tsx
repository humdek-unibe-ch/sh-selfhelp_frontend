/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState, useMemo, useCallback } from 'react';
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type OnChangeFn,
} from '@tanstack/react-table';
import {
  Card,
  Checkbox,
  Group,
  TextInput,
  Select,
  Badge,
  ActionIcon,
  Tooltip,
  Text,
  Stack,
  Button,
  Menu} from '@mantine/core';

import {
  IconSearch,
  IconEdit,
  IconTrash,
  IconEraser,
  IconLock,
  IconLockOpen,
  IconMail,
  IconUserCheck,
  IconDots,
  IconPlus,
  IconFileExport,
  IconFileImport,
  IconX,
  IconTimeline,
  IconHistory,
  IconBan,
  IconCircleCheck,
  IconClock,
  IconUsers,
} from '@tabler/icons-react';
import { useAdminColumnVisibility } from '../../../../store/adminTableColumns.store';
import { useStatusTilesOpen } from '../../../../store/statusTiles.store';
import Link from 'next/link';
import { formatClockOffset } from '../../../../../hooks/useUserTimeline';
import { RevisionHistoryModal } from '../../../shared/history';
import {
  useUsers,
  useUsersStats,
  useBulkAddUsersToGroup,
  useBulkRemoveUsersFromGroup,
  useBulkSendActivation,
  useBulkDeleteUsers,
  useExportUsersCsv,
  useImportUsersCsv,
} from '../../../../../hooks/useUsers';
import { useAllGroups } from '../../../../../hooks/useGroups';
import { useAllRoles } from '../../../../../hooks/useRoles';
import type {
  IUserBasic,
  IUsersListParams,
} from '../../../../../types/responses/admin/users.types';
import { USER_STATUS_LABELS, UserStatusBadge, UserStatusFilterSelect } from '../../shared/user-status';
import classes from './UsersList.module.css';
import { PageHeader } from '../../../shared/common/PageHeader';
import { EmptyState } from '../../../shared/common/EmptyState';
import { FilterActions, sameFilterValues } from '../../../shared/common/FilterControls';
import { SortHeader, adminTableClasses as tableStyles, AdminDataTable } from '../../shared/admin-table';
import { StatusTiles } from '../../shared/status-tiles';
import { UsersBulkActionsBar } from './UsersBulkActionsBar';
import { BulkGroupMembershipModal } from './BulkGroupMembershipModal';
import { BulkDeleteUsersModal } from './BulkDeleteUsersModal';
import { ImportUsersCsvModal } from './ImportUsersCsvModal';

interface IUsersListProps {
  onCreateUser?: () => void;
  onEditUser?: (userId: number) => void;
  onDeleteUser?: (userId: number, email: string) => void;
  onToggleBlock?: (userId: number, blocked: boolean) => void;
  onSendActivationMail?: (userId: number) => void;
  onImpersonateUser?: (userId: number) => void;
  onCleanUserData?: (userId: number, email: string) => void;
  permissions?: {
    canRead?: boolean;
    canCreate?: boolean;
    canUpdate?: boolean;
    canDelete?: boolean;
    canBlock?: boolean;
    canUnblock?: boolean;
    canImpersonate?: boolean;
  };
}

const TEST_BADGE_TOOLTIP =
  'Test participant: its records stay out of the data browser and exports unless asked';

export function UsersList({
  onCreateUser,
  onEditUser,
  onDeleteUser,
  onToggleBlock,
  onSendActivationMail,
  onImpersonateUser,
  onCleanUserData,
  permissions = {},
}: IUsersListProps) {
  // Filter form state (what user is editing)
  const [filterParams, setFilterParams] = useState<IUsersListParams>({
    page: 1,
    pageSize: 20,
    search: "",
    sort: "email",
    sortDirection: "asc",
  });

  // Applied params (what is sent to the API)
  const [params, setParams] = useState<IUsersListParams>(filterParams);

  // Row selection for the bulk actions, keyed by user id.
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // Bulk / CSV modals. `groupMode` doubles as the open flag for the group
  // membership modal: null closed, otherwise the direction it operates in.
  const [groupMode, setGroupMode] = useState<'add' | 'remove' | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [membershipHistoryOf, setMembershipHistoryOf] = useState<{ id: number; label: string } | null>(
    null,
  );

  // Fetch users data
  const { data: usersData, isFetching, error, refetch } = useUsers(params, { keepPrevious: true });
  const {
    data: statsData,
    isLoading: isLoadingStats,
    isError: isStatsError,
  } = useUsersStats();

  // Groups drive the Group filter dropdown.
  const { data: groupsData } = useAllGroups();
  const { data: rolesData } = useAllRoles();

  const bulkAddToGroup = useBulkAddUsersToGroup();
  const bulkRemoveFromGroup = useBulkRemoveUsersFromGroup();
  const bulkSendActivation = useBulkSendActivation();
  const bulkDelete = useBulkDeleteUsers();
  const exportCsv = useExportUsersCsv();
  const importCsv = useImportUsersCsv();

  const isBulkBusy =
    bulkAddToGroup.isPending ||
    bulkRemoveFromGroup.isPending ||
    bulkSendActivation.isPending ||
    bulkDelete.isPending;

  // Table sorting state
  const [sorting, setSorting] = useState<SortingState>([
    { id: filterParams.sort || "email", desc: filterParams.sortDirection === "desc" },
  ]);

  // Handle sorting change
  const handleSortingChange = useCallback<OnChangeFn<SortingState>>(
    (updaterOrValue) => {
      const newSorting =
        typeof updaterOrValue === "function"
          ? updaterOrValue(sorting)
          : updaterOrValue;

      setSorting(newSorting);

      if (newSorting.length > 0) {
        const sortField = newSorting[0];
        setParams((prev) => ({
          ...prev,
          sort: sortField.id as IUsersListParams["sort"],
          sortDirection: sortField.desc ? "desc" : "asc",
          page: 1, // Reset to first page when sorting
        }));
      }
    },
    [sorting],
  );

  // Handle search
  const handleSearch = useCallback((search: string) => {
    setFilterParams((prev) => ({
      ...prev,
      search,
      page: 1, // Reset to first page when searching
    }));
  }, []);

  // Handle search clear
  const handleClearSearch = useCallback(() => {
    setFilterParams((prev) => ({
      ...prev,
      search: "",
      page: 1,
    }));
  }, []);

  // Handle page change. Selection is per-page, so leaving the page drops it —
  // acting on ids that are no longer on screen is not what the count implies.
  const handlePageChange = useCallback((page: number) => {
    setSelectedIds(new Set());
    setParams((prev) => ({ ...prev, page }));
  }, []);

  // Handle page size change
  const handlePageSizeChange = useCallback((pageSize: string | null) => {
    if (pageSize) {
      setFilterParams((prev) => ({
        ...prev,
        pageSize: parseInt(pageSize, 10),
        page: 1, // Reset to first page when changing page size
      }));
    }
  }, []);

  // Reset filters
  const handleResetFilters = useCallback(() => {
    const defaultParams: IUsersListParams = {
      page: 1,
      pageSize: 20,
      search: "",
      sort: "email",
      sortDirection: "asc",
    };
    setFilterParams(defaultParams);
    setParams(defaultParams);
  }, []);

  // Apply filters
  const handleApplyFilters = useCallback(() => {
    setSelectedIds(new Set());
    setParams({ ...filterParams, page: 1 });
  }, [filterParams]);

  const handleSelectAll = useCallback((checked: boolean) => {
    setSelectedIds(checked ? new Set((usersData?.users ?? []).map((u) => u.id)) : new Set());
  }, [usersData]);

  const handleToggleRow = useCallback((userId: number, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(userId);
      } else {
        next.delete(userId);
      }
      return next;
    });
  }, []);

  const selectedUsers = useMemo(
    () => (usersData?.users ?? []).filter((u) => selectedIds.has(u.id)),
    [usersData, selectedIds],
  );

  const handleBulkGroupMembership = useCallback(
    (groupIds: number[]) => {
      const mutation = groupMode === 'remove' ? bulkRemoveFromGroup : bulkAddToGroup;
      mutation.mutate(
        { userIds: [...selectedIds], groupIds },
        {
          onSuccess: () => {
            setGroupMode(null);
            setSelectedIds(new Set());
          },
        },
      );
    },
    [groupMode, bulkAddToGroup, bulkRemoveFromGroup, selectedIds],
  );

  const handleBulkSendActivation = useCallback(() => {
    bulkSendActivation.mutate([...selectedIds], {
      onSuccess: () => setSelectedIds(new Set()),
    });
  }, [bulkSendActivation, selectedIds]);

  const handleBulkDelete = useCallback(() => {
    bulkDelete.mutate([...selectedIds], {
      onSuccess: () => {
        setBulkDeleteOpen(false);
        setSelectedIds(new Set());
      },
    });
  }, [bulkDelete, selectedIds]);

  const handleImportCsv = useCallback(
    (file: File) => {
      importCsv.mutate(file, { onSuccess: () => setImportOpen(false) });
    },
    [importCsv],
  );

  const rows = usersData?.users ?? [];
  const allSelected = rows.length > 0 && rows.every((u) => selectedIds.has(u.id));
  const someSelected = rows.some((u) => selectedIds.has(u.id));

  // Define table columns
  const columns = useMemo<ColumnDef<IUserBasic>[]>(
    () => [
      {
        id: "select",
        meta: { width: 48 },
        header: () => (
          <Checkbox
            aria-label="Select all users on this page"
            checked={allSelected}
            indeterminate={someSelected && !allSelected}
            onChange={(e) => handleSelectAll(e.currentTarget.checked)}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            aria-label={`Select ${row.original.email}`}
            checked={selectedIds.has(row.original.id)}
            onChange={(e) => handleToggleRow(row.original.id, e.currentTarget.checked)}
          />
        ),
        enableSorting: false,
      },
      {
        accessorKey: "id",
        meta: { label: 'ID', width: 70 },
        enableHiding: false,
        header: ({ column }) => <SortHeader label="ID" column={column} />,
        cell: ({ row }) => (
          <Text size="sm" c="dimmed">
            {row.original.id}
          </Text>
        ),
        enableSorting: true,
      },
      {
        accessorKey: "email",
        meta: { label: 'User', pinned: true },
        enableHiding: false,
        header: ({ column }) => <SortHeader label="User" column={column} />,
        cell: ({ row }) => {
          const u = row.original;
          const displayName = u.name || u.user_name || u.email;
          const clockOffset = u.test_clock_offset_seconds ?? 0;
          return (
            <div className={classes.userText}>
              <Group gap={6} wrap="nowrap" className={classes.userNameRow}>
                <Text size="sm" fw={600} className={classes.userName}>
                  {displayName}
                </Text>
                {u.is_test && (
                  <Tooltip label={TEST_BADGE_TOOLTIP} withArrow>
                    <Badge size="xs" variant="light" color="violet" radius="sm">
                      Test
                    </Badge>
                  </Tooltip>
                )}
              </Group>
              <Group gap={6} wrap="nowrap">
                <Text size="xs" c="dimmed" className={classes.userEmail}>
                  {u.email}
                </Text>
                {u.is_test && clockOffset > 0 && (
                  <Text size="xs" c="violet">
                    Clock +{formatClockOffset(clockOffset)}
                  </Text>
                )}
              </Group>
            </div>
          );
        },
        enableSorting: true,
      },
      {
        accessorKey: "user_name",
        meta: { label: 'Username', width: 180 },
        header: () => <span className={tableStyles.colHeader}>Username</span>,
        cell: ({ row }) => (
          <Text size="sm">{row.original.user_name || "—"}</Text>
        ),
      },
      {
        accessorKey: "code",
        meta: { label: 'User code', width: 140 },
        header: () => <span className={tableStyles.colHeader}>User Code</span>,
        cell: ({ row }) =>
          row.original.code ? (
            <span className={tableStyles.monoCell}>{row.original.code}</span>
          ) : (
            <Text size="xs" c="dimmed">—</Text>
          ),
      },
      {
        accessorKey: "user_type",
        meta: { label: 'Type', width: 100 },
        header: ({ column }) => <SortHeader label="Type" column={column} />,
        cell: ({ row }) => (
          <Badge
            variant="light"
            color={row.original.user_type_code === "admin" ? "red" : "blue"}
            size="sm"
            radius="sm"
            styles={{ label: { textTransform: "capitalize" } }}
          >
            {row.original.user_type}
          </Badge>
        ),
        enableSorting: true,
      },
      {
        accessorKey: "status",
        meta: { label: 'Status', width: 110 },
        header: ({ column }) => <SortHeader label="Status" column={column} />,
        cell: ({ row }) => <UserStatusBadge status={row.original.status} blocked={row.original.blocked} />,
        enableSorting: true,
      },
      {
        accessorKey: "groups",
        meta: { label: 'Groups', width: 140 },
        header: () => <span className={tableStyles.colHeader}>Groups</span>,
        cell: ({ row }) => {
          const groups = row.original.groups?.split(/[,;]/).map((g) => g.trim()).filter(Boolean) ?? [];
          if (groups.length === 0) return <Text size="xs" c="dimmed">—</Text>;
          return (
            <Group gap={4} wrap="wrap">
              {groups.map((g) => (
                <Badge key={g} variant="light" color="gray" size="sm" radius="sm">
                  {g}
                </Badge>
              ))}
            </Group>
          );
        },
      },
      {
        accessorKey: "roles",
        meta: { label: 'Roles', width: 150 },
        header: () => <span className={tableStyles.colHeader}>Roles</span>,
        cell: ({ row }) => {
          const roles = row.original.roles?.split(/[,;]/).map((r) => r.trim()).filter(Boolean) ?? [];
          if (roles.length === 0) return <Text size="xs" c="dimmed">—</Text>;
          return (
            <Group gap={4} wrap="wrap">
              {roles.map((r) => (
                <Badge key={r} variant="light" color="blue" size="sm" radius="sm">
                  {r}
                </Badge>
              ))}
            </Group>
          );
        },
      },
      {
        accessorKey: "last_login",
        meta: { label: 'Last login', width: 140 },
        header: ({ column }) => <SortHeader label="Last Login" column={column} />,
        cell: ({ row }) => (
          <Text size="xs" c="dimmed">
            {row.original.last_login || "Never"}
          </Text>
        ),
        enableSorting: true,
      },
      {
        accessorKey: "user_activity",
        meta: { label: 'Activity', width: 100 },
        header: () => <span className={tableStyles.colHeader}>Activity</span>,
        cell: ({ row }) => (
          <Text size="xs" c="dimmed">
            {row.original.user_activity}
          </Text>
        ),
      },
      {
        id: "actions",
        meta: { width: 150 },
        header: () => <span className={tableStyles.colHeader}>Actions</span>,
        cell: ({ row }) => (
          <Group gap={2} wrap="nowrap" className={tableStyles.actionsCell}>
            {permissions.canRead !== false && (
              <Tooltip label="Timeline" withArrow>
                <ActionIcon
                  component={Link}
                  href={`/admin/users/${row.original.id}/timeline`}
                  variant="subtle"
                  color="gray"
                  size="sm"
                  aria-label="Timeline"
                >
                  <IconTimeline size={16} />
                </ActionIcon>
              </Tooltip>
            )}

            {permissions.canRead !== false && (
              <Tooltip label="Membership history" withArrow>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="sm"
                  aria-label="Membership history"
                  onClick={() =>
                    setMembershipHistoryOf({
                      id: row.original.id,
                      label: row.original.name || row.original.user_name || row.original.email,
                    })
                  }
                >
                  <IconHistory size={16} />
                </ActionIcon>
              </Tooltip>
            )}

            <Tooltip label="Edit user" withArrow>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label="Edit user"
                onClick={() => onEditUser?.(row.original.id)}
                disabled={!permissions.canUpdate}
              >
                <IconEdit size={16} />
              </ActionIcon>
            </Tooltip>

            <Tooltip label={row.original.blocked ? "Unblock user" : "Block user"} withArrow>
              <ActionIcon
                variant="subtle"
                size="sm"
                color={row.original.blocked ? "green" : "red"}
                aria-label={row.original.blocked ? "Unblock user" : "Block user"}
                onClick={() =>
                  onToggleBlock?.(row.original.id, !row.original.blocked)
                }
                disabled={
                  row.original.blocked
                    ? !permissions.canUnblock
                    : !permissions.canBlock
                }
              >
                {row.original.blocked ? (
                  <IconLockOpen size={16} />
                ) : (
                  <IconLock size={16} />
                )}
              </ActionIcon>
            </Tooltip>

            <Menu shadow="md" width={200} position="bottom-end" withArrow>
              <Menu.Target>
                <ActionIcon variant="subtle" color="gray" size="sm" aria-label="More actions">
                  <IconDots size={16} />
                </ActionIcon>
              </Menu.Target>

              <Menu.Dropdown>
                <Menu.Item
                  leftSection={<IconMail size={14} />}
                  onClick={() => onSendActivationMail?.(row.original.id)}
                  disabled={!permissions.canUpdate}
                >
                  Send activation mail
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconUserCheck size={14} />}
                  onClick={() => onImpersonateUser?.(row.original.id)}
                  disabled={!permissions.canImpersonate}
                >
                  Impersonate user
                </Menu.Item>
                <Menu.Divider />
                <Menu.Item
                  leftSection={<IconEraser size={14} />}
                  color="red"
                  onClick={() =>
                    onCleanUserData?.(row.original.id, row.original.email)
                  }
                  disabled={!permissions.canUpdate}
                >
                  Clean user data
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconTrash size={14} />}
                  color="red"
                  onClick={() =>
                    onDeleteUser?.(row.original.id, row.original.email)
                  }
                  disabled={!permissions.canDelete}
                >
                  Delete user
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        ),
      },
    ],
    [
      allSelected,
      someSelected,
      selectedIds,
      handleSelectAll,
      handleToggleRow,
      onEditUser,
      onDeleteUser,
      onToggleBlock,
      onSendActivationMail,
      onImpersonateUser,
      onCleanUserData,
      permissions.canRead,
      permissions.canBlock,
      permissions.canDelete,
      permissions.canImpersonate,
      permissions.canUnblock,
      permissions.canUpdate,
    ],
  );

  // Initialize table
  const statusTiles = useStatusTilesOpen('users');
  const { columnVisibility, onColumnVisibilityChange, defaultColumnVisibility } = useAdminColumnVisibility('users', ['user_name', 'code', 'user_type', 'user_activity']);
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table's useReactTable returns non-memoizable functions by design; React Compiler intentionally skips memoizing here
  const table = useReactTable({
    data: usersData?.users || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    manualPagination: true,
    state: {
      sorting,
      columnVisibility,
    },
    onSortingChange: handleSortingChange,
    onColumnVisibilityChange,
    initialState: { columnVisibility: defaultColumnVisibility },
    enableSortingRemoval: false,
  });

  if (error) {
    return (
      <Card>
        <Text c="red" ta="center">
          Failed to load users. Please try again.
        </Text>
      </Card>
    );
  }

  return (
    <div>
      <Stack gap="md">
        {/* Standardized Header */}
        <PageHeader
          title="Users Management"
          subtitle="Manage user accounts, permissions, and settings"
          badge={usersData?.pagination.totalCount}
          badgeLoading={usersData === undefined && isFetching}
          badgeAriaLabel="users"
          badgeToggle={{ opened: statusTiles.opened, onToggle: statusTiles.toggle, controls: 'users-counts' }}
        >
          <Group gap="xs">
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={onCreateUser}
              disabled={!permissions.canCreate}
            >
              Add User
            </Button>
            <Button
              variant="default"
              leftSection={<IconFileImport size={16} />}
              onClick={() => setImportOpen(true)}
              disabled={!permissions.canCreate}
            >
              Import CSV
            </Button>
            <Button
              variant="default"
              leftSection={<IconFileExport size={16} />}
              onClick={() => exportCsv.mutate(params)}
              loading={exportCsv.isPending}
            >
              Export
            </Button>
          </Group>
        </PageHeader>

        <StatusTiles
          noun="users"
          tiles={[
            { key: undefined, label: 'Total users', count: statsData?.total, color: 'blue', icon: IconUsers },
            { key: 'active', label: USER_STATUS_LABELS.active, count: statsData?.active, color: 'green', icon: IconCircleCheck },
            { key: 'invited', label: USER_STATUS_LABELS.invited, count: statsData?.invited, color: 'orange', icon: IconClock },
            { key: 'imported', label: USER_STATUS_LABELS.imported, count: statsData?.imported, color: 'grape', icon: IconFileImport },
            { key: 'blocked', label: USER_STATUS_LABELS.blocked, count: statsData?.blocked, color: 'red', icon: IconBan },
          ]}
          isLoading={isLoadingStats}
          isError={isStatsError}
          activeKey={params.status}
          id="users-counts"
          opened={statusTiles.opened}
          alwaysShowOther
        />

        {/* Filters. Search gets its own full-width row so the long placeholder
            is never squeezed by the fixed-width selects beside it; the selects
            wrap onto as many rows as they need on narrow viewports. */}
        <Card withBorder p="md">
          <Stack gap="md">
            <TextInput
              aria-label="Search users"
              placeholder="Search users by email, name, or code..."
              leftSection={<IconSearch size={16} />}
              rightSection={
                filterParams.search ? (
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    size="sm"
                    aria-label="Clear search"
                    onClick={handleClearSearch}
                  >
                    <IconX size={14} />
                  </ActionIcon>
                ) : null
              }
              value={filterParams.search}
              onChange={(e) => handleSearch(e.currentTarget.value)}
            />

            <Group gap="md" align="flex-end" justify="space-between" wrap="wrap">
              <Group gap="md" align="flex-end" wrap="wrap">
                <UserStatusFilterSelect
                  value={filterParams.status}
                  onChange={(status) => setFilterParams((prev) => ({ ...prev, status, page: 1 }))}
                />

                <Select
                  label="Group"
                  placeholder="All"
                  value={filterParams.id_groups?.toString() ?? null}
                  onChange={(value) =>
                    setFilterParams((prev) => ({
                      ...prev,
                      id_groups: value ? Number(value) : undefined,
                      page: 1,
                    }))
                  }
                  data={(groupsData?.groups ?? []).map((group) => ({
                    value: group.id.toString(),
                    label: group.name,
                  }))}
                  searchable
                  clearable
                  w={160}
                />

                <Select
                  label="Role"
                  placeholder="All"
                  value={filterParams.id_roles?.toString() ?? null}
                  onChange={(value) =>
                    setFilterParams((prev) => ({
                      ...prev,
                      id_roles: value ? Number(value) : undefined,
                      page: 1,
                    }))
                  }
                  data={(rolesData?.roles ?? []).map((role) => ({
                    value: role.id.toString(),
                    label: role.name,
                  }))}
                  searchable
                  clearable
                  w={160}
                />

                <Select
                  label="Rows per page"
                  value={filterParams.pageSize?.toString()}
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
              </Group>

              <FilterActions
                onApply={handleApplyFilters}
                onReset={handleResetFilters}
                onRefresh={refetch}
                isApplyDisabled={sameFilterValues(filterParams, params)}
              />
            </Group>
          </Stack>
        </Card>

        {/* Table */}
        <AdminDataTable
          table={table}
          itemLabel="users"
          isFirstLoad={usersData === undefined && isFetching}
          isEmpty={usersData !== undefined && (!usersData?.users || usersData.users.length === 0)}
          emptyState={
            <EmptyState
              title="No users found"
              description={
                params.search || params.status || params.id_groups || params.id_roles
                  ? "Try adjusting your search or filters"
                  : "Get started by creating your first user"
              }
            />
          }
          pagination={usersData?.pagination ? { page: usersData?.pagination.page, pageSize: usersData?.pagination.pageSize, totalPages: usersData?.pagination.totalPages, totalCount: usersData?.pagination.totalCount, onPageChange: handlePageChange } : undefined}
          aboveTable={
            selectedIds.size > 0 && (
              <UsersBulkActionsBar
                selectedCount={selectedIds.size}
                onAddToGroup={() => setGroupMode('add')}
                onRemoveFromGroup={() => setGroupMode('remove')}
                onSendActivation={handleBulkSendActivation}
                onDelete={() => setBulkDeleteOpen(true)}
                isBusy={isBulkBusy}
                permissions={permissions}
              />
            )
          }
        />
      </Stack>

      <BulkGroupMembershipModal
        opened={groupMode !== null}
        onClose={() => setGroupMode(null)}
        mode={groupMode ?? 'add'}
        selectedCount={selectedIds.size}
        onConfirm={handleBulkGroupMembership}
        isLoading={bulkAddToGroup.isPending || bulkRemoveFromGroup.isPending}
      />

      <BulkDeleteUsersModal
        opened={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        users={selectedUsers}
        onConfirm={handleBulkDelete}
        isLoading={bulkDelete.isPending}
      />

      <ImportUsersCsvModal
        opened={importOpen}
        onClose={() => setImportOpen(false)}
        onConfirm={handleImportCsv}
        isLoading={importCsv.isPending}
      />

      {membershipHistoryOf && (
        <RevisionHistoryModal
          opened
          onClose={() => setMembershipHistoryOf(null)}
          kind="membership"
          itemId={membershipHistoryOf.id}
          title={`History · groups and roles of ${membershipHistoryOf.label}`}
        />
      )}
    </div>
  );
}
