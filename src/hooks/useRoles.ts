/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminRoleApi } from '../api/admin/role.api';
import { AdminRestoreApi } from '../api/admin/restore.api';
import { useRestoreMutation } from './mutations/useRestoreMutation';
import { REACT_QUERY_CONFIG, refetchOnMountWhenInvalidated } from '../config/react-query.config';
import { notifications } from '@mantine/notifications';
import type { 
  IRolesListParams, 
  IRolesListResponse,
} from '../types/responses/admin/roles.types';
import type {
  ICreateRoleRequest,
  IUpdateRoleRequest
} from '../types/requests/admin/roles.types';
import { getApiErrorText } from '../utils/mutation-error-handler';

// Query keys. The root is the registry's `ROLES_ALL`: other hooks (the users
// mutations that change role membership) invalidate it too.
const ROLES_QUERY_KEYS = {
  all: REACT_QUERY_CONFIG.QUERY_KEYS.ROLES_ALL,
  everyRole: () => [...ROLES_QUERY_KEYS.all, 'every'] as const,
  lists: () => [...ROLES_QUERY_KEYS.all, 'list'] as const,
  list: (params: IRolesListParams) => [...ROLES_QUERY_KEYS.lists(), params] as const,
  details: () => [...ROLES_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: number) => [...ROLES_QUERY_KEYS.details(), id] as const,
  permissions: (id: number) => [...ROLES_QUERY_KEYS.all, 'permissions', id] as const,
};

// Get paginated roles. The member counts change when users are deleted from the
// Users page, so an invalidation made while this list was unmounted still
// refetches it at the next mount.
export function useRoles(params: IRolesListParams = {}) {
  return useQuery({
    queryKey: ROLES_QUERY_KEYS.list(params),
    queryFn: () => AdminRoleApi.getRoles(params),
    staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.STATIC.staleTime,
    refetchOnMount: refetchOnMountWhenInvalidated,
    // A filter or page change keeps the current rows on screen until the new ones arrive (DESIGN.md Loading).
    placeholderData: keepPreviousData,
  });
}

/**
 * EVERY role by name, for pickers (see `useAllGroups`): the list endpoint serves
 * at most 100 rows per request, so this reads all pages. Shares the `roles` key
 * root, so every role mutation that invalidates `ROLES_QUERY_KEYS.all` refreshes
 * it too.
 *
 * A dialog that is always mounted but mostly closed passes `enabled: opened`, so
 * the list is read when someone needs it rather than on every page visit.
 */
export function useAllRoles({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ROLES_QUERY_KEYS.everyRole(),
    queryFn: async (): Promise<Pick<IRolesListResponse, 'roles'>> => ({
      roles: await AdminRoleApi.getAllRoles(),
    }),
    staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.STATIC.staleTime,
    refetchOnMount: refetchOnMountWhenInvalidated,
    enabled,
  });
}

// Get role details. The role carries what the signed-in person may do with it
// (`can_update`, `can_delete`), so a copy read for another person is read again.
export function useRoleDetails(roleId: number) {
  return useQuery({
    queryKey: ROLES_QUERY_KEYS.detail(roleId),
    queryFn: () => AdminRoleApi.getRoleById(roleId),
    enabled: !!roleId,
    staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
    refetchOnMount: refetchOnMountWhenInvalidated,
  });
}

// Get role permissions
// Create role mutation
export function useCreateRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ICreateRoleRequest) => AdminRoleApi.createRole(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROLES_QUERY_KEYS.all });
      notifications.show({
        title: 'Success',
        message: 'Role created successfully',
        color: 'green',
      });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Error',
        message: getApiErrorText(error) || 'Failed to create role',
        color: 'red',
      });
    },
  });
}

// Update role mutation
export function useUpdateRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ roleId, data }: { roleId: number; data: IUpdateRoleRequest }) =>
      AdminRoleApi.updateRole(roleId, data),
    onSuccess: () => {
      // The ['roles'] prefix also covers this role's detail key.
      void queryClient.invalidateQueries({ queryKey: ROLES_QUERY_KEYS.all });
      notifications.show({
        title: 'Success',
        message: 'Role updated successfully',
        color: 'green',
      });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Error',
        message: getApiErrorText(error) || 'Failed to update role',
        color: 'red',
      });
    },
  });
}

// Delete role mutation
export function useDeleteRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (roleId: number) => AdminRoleApi.deleteRole(roleId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROLES_QUERY_KEYS.all });
      notifications.show({
        title: 'Success',
        message: 'Role marked as deleted. It can be restored with "Show deleted".',
        color: 'green',
      });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Error',
        message: getApiErrorText(error) || 'Failed to delete role',
        color: 'red',
      });
    },
  });
}

/** Bring a marked-deleted role back (C3); `409 name_taken` or `403` when the caller lacks a right in the role. */
export function useRestoreRole() {
  return useRestoreMutation<number>({
    kindLabel: 'Role',
    restore: (roleId) => AdminRestoreApi.role(roleId),
    invalidate: [ROLES_QUERY_KEYS.all],
  });
}

// Update role permissions mutation
// Add permissions to role mutation
// Remove permissions from role mutation