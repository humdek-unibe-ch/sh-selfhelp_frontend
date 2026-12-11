/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { keepPreviousData, useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { AdminUserApi } from '../api/admin/user.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import type {
  IUsersListParams,
  IBulkOperationResult,
  ICleanUserDataResult,
} from '../types/responses/admin/users.types';
import type {
  ICreateUserRequest,
  IUpdateUserRequest,
  IToggleUserBlockRequest
} from '../types/requests/admin/users.types';
import { parseApiError } from '../utils/mutation-error-handler';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconX } from '@tabler/icons-react';
import React from 'react';
import { useImpersonationStore } from '../app/store/impersonation.store';

// Query Keys
export const USER_QUERY_KEYS = {
  all: ['users'] as const,
  lists: () => [...USER_QUERY_KEYS.all, 'list'] as const,
  list: (params: IUsersListParams) => [...USER_QUERY_KEYS.lists(), params] as const,
  stats: () => [...USER_QUERY_KEYS.all, 'stats'] as const,
  details: () => [...USER_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: number) => [...USER_QUERY_KEYS.details(), id] as const,
  groups: (id: number) => [...USER_QUERY_KEYS.all, 'groups', id] as const,
  roles: (id: number) => [...USER_QUERY_KEYS.all, 'roles', id] as const,
};

/**
 * What a change of group membership touches besides the users list: each
 * affected user's own details and group list (the edit form prefills from the
 * cached details, so a stale copy would overwrite the new membership on the next
 * save) and the group lists (they show the member count).
 */
function refreshMembership(queryClient: QueryClient, userIds: number[]): void {
  userIds.forEach((id) => {
    void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.detail(id) });
    void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.groups(id) });
  });
  void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.lists() });
  void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.GROUPS_ALL });
}

/**
 * The user form can change both group and role membership (and a new user starts
 * with some): the group and role lists show member counts.
 */
function refreshMemberCounts(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.GROUPS_ALL });
  void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ROLES_ALL });
}

/**
 * An activation mail writes a new validation code and an activity entry for the
 * user, so the users list (code, activity count) and the user's details refresh.
 */
function refreshActivated(queryClient: QueryClient, userIds: number[]): void {
  userIds.forEach((id) => {
    void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.detail(id) });
  });
  void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.lists() });
}

/**
 * The data rows and scheduled jobs of a user are erased with the user and by
 * "clean user data": refresh every screen that lists them (the Data browser's
 * rows, the scheduled-jobs list, its calendar and its stat tiles).
 */
function refreshErasedUserData(queryClient: QueryClient): void {
  const keys = REACT_QUERY_CONFIG.QUERY_KEYS;
  void queryClient.invalidateQueries({ queryKey: keys.ADMIN_DATA_ROWS_ALL });
  void queryClient.invalidateQueries({ queryKey: keys.SCHEDULED_JOBS_ALL });
  void queryClient.invalidateQueries({ queryKey: keys.SCHEDULED_JOBS_CALENDAR_ALL });
  void queryClient.invalidateQueries({ queryKey: keys.SCHEDULED_JOBS_STATS });
}

/**
 * Deleting users also takes them out of their groups and roles (member counts)
 * and erases their data. Only users the backend really deleted lose their cached
 * details: a rejected user still exists and its cached copies stay valid.
 */
function forgetDeletedUsers(queryClient: QueryClient, deletedIds: number[]): void {
  deletedIds.forEach((id) => {
    queryClient.removeQueries({ queryKey: USER_QUERY_KEYS.detail(id) });
    queryClient.removeQueries({ queryKey: USER_QUERY_KEYS.groups(id) });
    queryClient.removeQueries({ queryKey: USER_QUERY_KEYS.roles(id) });
  });
  void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.lists() });
  void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.stats() });
  void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.GROUPS_ALL });
  void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ROLES_ALL });
  refreshErasedUserData(queryClient);
}

// Common error handler
const handleMutationError = (error: unknown) => {
  const { errorMessage, errorTitle } = parseApiError(error);
  notifications.show({
    title: errorTitle,
    message: errorMessage,
    icon: React.createElement(IconX, { size: '1rem' }),
    color: 'red',
    autoClose: 8000,
    position: 'top-center',
  });
};

/**
 * Report a bulk outcome honestly: a partial failure is not a success. The
 * backend reports per-user results, so a run where some users were rejected
 * (permissions, already-deleted, bad state) says so and names the count.
 */
const notifyBulkResult = (result: IBulkOperationResult, pastTenseAction: string) => {
  const okCount = result.succeeded.length;
  const failCount = result.failed.length;

  if (failCount === 0) {
    notifications.show({
      title: 'Done',
      message: `${okCount} user(s) ${pastTenseAction}.`,
      icon: React.createElement(IconCheck, { size: '1rem' }),
      color: 'green',
      autoClose: 5000,
      position: 'top-center',
    });
    return;
  }

  notifications.show({
    title: okCount > 0 ? 'Partially Completed' : 'Failed',
    message:
      okCount > 0
        ? `${okCount} user(s) ${pastTenseAction}; ${failCount} failed: ${result.failed[0]?.reason ?? 'unknown error'}`
        : `No users were ${pastTenseAction}. ${result.failed[0]?.reason ?? 'unknown error'}`,
    icon: React.createElement(IconX, { size: '1rem' }),
    color: okCount > 0 ? 'orange' : 'red',
    autoClose: 10000,
    position: 'top-center',
  });
};

/**
 * Hook to fetch paginated users list with search and sorting.
 *
 * `options.enabled` lets callers defer the request (default `true`). Screens
 * that only need the users list to populate a filter dropdown can gate it on
 * first interaction so the list isn't fetched on every page open.
 */
export function useUsers(params: IUsersListParams = {}, options?: { enabled?: boolean; keepPrevious?: boolean }) {
  return useQuery({
    queryKey: USER_QUERY_KEYS.list(params),
    queryFn: () => AdminUserApi.getUsers(params),
    staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.USER_DATA.staleTime,
    enabled: options?.enabled ?? true,
    // `keepPrevious`: the Users list keeps its rows on screen while a filter or page change loads (DESIGN.md
    // Loading). Pickers and the member modal leave it off, so they never show another filter's people.
    placeholderData: options?.keepPrevious ? keepPreviousData : undefined,
  });
}

/**
 * Hook to fetch the user counts for the stat tiles.
 *
 * Intentionally takes no params: the backend scopes them to the users the
 * caller can see, and they describe that whole visible set rather than the
 * filtered result, so they must not refetch as filters change.
 */
export function useUsersStats() {
  return useQuery({
    queryKey: USER_QUERY_KEYS.stats(),
    queryFn: () => AdminUserApi.getUsersStats(),
    staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.USER_DATA.staleTime,
  });
}

/**
 * Delete one or more users. Single deletes pass a one-element array so there
 * is one code path for both.
 */
export function useBulkDeleteUsers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userIds: number[]) => AdminUserApi.bulkDeleteUsers({ user_ids: userIds }),
    onSuccess: (result) => {
      forgetDeletedUsers(queryClient, result.succeeded);

      notifyBulkResult(result, 'deleted');
    },
    onError: handleMutationError,
  });
}

/**
 * Add one or more users to one or more groups.
 */
export function useBulkAddUsersToGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userIds, groupIds }: { userIds: number[]; groupIds: number[] }) =>
      AdminUserApi.bulkAddUsersToGroup({ user_ids: userIds, group_ids: groupIds }),
    onSuccess: (result) => {
      refreshMembership(queryClient, result.succeeded);

      notifyBulkResult(result, 'added to the group');
    },
    onError: handleMutationError,
  });
}

/**
 * Remove one or more users from one or more groups.
 */
export function useBulkRemoveUsersFromGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userIds, groupIds }: { userIds: number[]; groupIds: number[] }) =>
      AdminUserApi.bulkRemoveUsersFromGroup({ user_ids: userIds, group_ids: groupIds }),
    onSuccess: (result) => {
      refreshMembership(queryClient, result.succeeded);

      notifyBulkResult(result, 'removed from the group');
    },
    onError: handleMutationError,
  });
}

/**
 * Send activation mail to one or more users.
 */
export function useBulkSendActivation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userIds: number[]) => AdminUserApi.bulkSendActivation({ user_ids: userIds }),
    onSuccess: (result) => {
      refreshActivated(queryClient, result.succeeded);

      notifyBulkResult(result, 'sent an activation mail');
    },
    onError: handleMutationError,
  });
}

/**
 * Export the current filtered users list as a CSV download.
 */
export function useExportUsersCsv() {
  return useMutation({
    mutationFn: (params: IUsersListParams) => AdminUserApi.exportUsersCsv(params),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      // The server names the file; only fall back if the header is missing.
      if (filename) link.download = filename;
      link.click();
      URL.revokeObjectURL(url);

      notifications.show({
        title: 'Export Ready',
        message: 'The users CSV has been downloaded.',
        icon: React.createElement(IconCheck, { size: '1rem' }),
        color: 'green',
        autoClose: 5000,
        position: 'top-center',
      });
    },
    onError: handleMutationError,
  });
}

/**
 * Import users from a CSV file.
 */
export function useImportUsersCsv() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => AdminUserApi.importUsersCsv(file),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.lists() });
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.stats() });

      const hasErrors = result.errors.length > 0;
      notifications.show({
        title: hasErrors ? 'Import Finished With Errors' : 'Import Complete',
        message: hasErrors
          ? `Imported ${result.imported}, skipped ${result.skipped}. ${result.errors.length} row(s) failed.`
          : `Imported ${result.imported} user(s).`,
        icon: React.createElement(hasErrors ? IconX : IconCheck, { size: '1rem' }),
        color: hasErrors ? 'orange' : 'green',
        autoClose: hasErrors ? 10000 : 5000,
        position: 'top-center',
      });
    },
    onError: handleMutationError,
  });
}

/**
 * Hook to fetch single user details
 */
export function useUser(userId: number) {
  return useQuery({
    queryKey: USER_QUERY_KEYS.detail(userId),
    queryFn: () => AdminUserApi.getUserById(userId),
    enabled: !!userId,
  });
}

/**
 * Hook to create a new user
 */
export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userData: ICreateUserRequest) => AdminUserApi.createUser(userData),
    onSuccess: (data) => {
      // Invalidate users list to refresh data
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.lists() });
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.stats() });
      refreshMemberCounts(queryClient);

      notifications.show({
        title: 'User Created',
        message: `User ${data.email} was created successfully!`,
        icon: React.createElement(IconCheck, { size: '1rem' }),
        color: 'green',
        autoClose: 5000,
        position: 'top-center',
      });
    },
    onError: handleMutationError,
  });
}

/**
 * Hook to update user
 */
export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, userData }: { userId: number; userData: IUpdateUserRequest }) =>
      AdminUserApi.updateUser(userId, userData),
    onSuccess: (data, { userId }) => {
      // Update specific user cache
      queryClient.setQueryData(USER_QUERY_KEYS.detail(userId), data);
      // Invalidate users list to refresh data
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.lists() });
      refreshMemberCounts(queryClient);
      
      notifications.show({
        title: 'User Updated',
        message: `User ${data.email} was updated successfully!`,
        icon: React.createElement(IconCheck, { size: '1rem' }),
        color: 'green',
        autoClose: 5000,
        position: 'top-center',
      });
    },
    onError: handleMutationError,
  });
}

/**
 * Hook to delete user
 */
export function useDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: number) => AdminUserApi.deleteUser(userId),
    onSuccess: (_, userId) => {
      forgetDeletedUsers(queryClient, [userId]);

      notifications.show({
        title: 'User Deleted',
        message: 'User was deleted successfully!',
        icon: React.createElement(IconCheck, { size: '1rem' }),
        color: 'green',
        autoClose: 5000,
        position: 'top-center',
      });
    },
    onError: handleMutationError,
  });
}

/**
 * Hook to toggle user block status
 */
export function useToggleUserBlock() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, data }: { userId: number; data: IToggleUserBlockRequest }) =>
      AdminUserApi.toggleUserBlock(userId, data),
    onSuccess: (data, { userId, data: blockData }) => {
      // Update specific user cache
      queryClient.setQueryData(USER_QUERY_KEYS.detail(userId), data);
      // Invalidate users list to refresh data
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.lists() });
      // Blocking moves a user between the Active and Blocked tiles.
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.stats() });

      notifications.show({
        title: blockData.blocked ? 'User Blocked' : 'User Unblocked',
        message: `User ${data.email} was ${blockData.blocked ? 'blocked' : 'unblocked'} successfully!`,
        icon: React.createElement(IconCheck, { size: '1rem' }),
        color: 'green',
        autoClose: 5000,
        position: 'top-center',
      });
    },
    onError: handleMutationError,
  });
}

/**
 * Hook to send activation mail
 */
export function useSendActivationMail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: number) => AdminUserApi.sendActivationMail(userId),
    onSuccess: (_, userId) => {
      refreshActivated(queryClient, [userId]);

      notifications.show({
        title: 'Activation Mail Sent',
        message: 'Activation mail was sent successfully!',
        icon: React.createElement(IconCheck, { size: '1rem' }),
        color: 'green',
        autoClose: 5000,
        position: 'top-center',
      });
    },
    onError: handleMutationError,
  });
}

/** Rows the backend hard-deletes (F59 group "Erased"). */
const CLEAN_ERASED_LABELS: Record<string, [singular: string, plural: string]> = {
  data_rows: ['data record', 'data records'],
  data_cells: ['data field', 'data fields'],
  scheduled_jobs: ['scheduled action', 'scheduled actions'],
  scheduled_job_recipients: ['scheduled recipient', 'scheduled recipients'],
  action_trigger_logs: ['trigger log entry', 'trigger log entries'],
  action_assignments: ['randomization assignment', 'randomization assignments'],
  attention_items: ['needs-attention item', 'needs-attention items'],
  data_revisions: ['history revision', 'history revisions'],
  data_revision_changes: ['history revision change', 'history revision changes'],
  data_revision_values: ['stored revision value', 'stored revision values'],
  user_navigation_state: ['navigation state row', 'navigation state rows'],
  api_request_logs: ['request log entry', 'request log entries'],
  form_files: ['uploaded file', 'uploaded files'],
};

/** Rows kept but unlinked from the person (F59 group "Detached but kept"). */
const CLEAN_DETACHED_LABELS: Record<string, [singular: string, plural: string]> = {
  transactions: ['activity entry', 'activity entries'],
  data_access_audits: ['access audit entry', 'access audit entries'],
  data_revision_actor_links: ['history actor link', 'history actor links'],
};

const CLEAN_ERASED_ORDER = Object.keys(CLEAN_ERASED_LABELS);
const CLEAN_DETACHED_ORDER = Object.keys(CLEAN_DETACHED_LABELS);

function countPhrase(count: number, [singular, plural]: [string, string]): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function joinPhrases(parts: string[]): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

function erasedPhrases(removed: NonNullable<ICleanUserDataResult['removed']>): string[] {
  return CLEAN_ERASED_ORDER.flatMap((key) => {
    const count = removed[key];
    if (!count || count <= 0 || !(key in CLEAN_ERASED_LABELS)) return [];
    return [countPhrase(count, CLEAN_ERASED_LABELS[key])];
  });
}

function detachedPhrases(removed: NonNullable<ICleanUserDataResult['removed']>): string[] {
  return CLEAN_DETACHED_ORDER.flatMap((key) => {
    const count = removed[key];
    if (!count || count <= 0 || !(key in CLEAN_DETACHED_LABELS)) return [];
    return [countPhrase(count, CLEAN_DETACHED_LABELS[key])];
  });
}

function redactedPhrase(removed: NonNullable<ICleanUserDataResult['removed']>): string | null {
  const redacted = removed.scheduled_jobs_redacted ?? 0;
  if (redacted <= 0) return null;
  const head =
    `${redacted} message${redacted === 1 ? '' : 's'} about the person went to other recipients: ` +
    'kept with their text removed';
  const cancelled = removed.scheduled_jobs_cancelled ?? 0;
  if (cancelled <= 0) return head;
  const tail =
    cancelled === 1
      ? ' (1 was still queued and is cancelled)'
      : ` (${cancelled} were still queued and are cancelled)`;
  return `${head}${tail}`;
}

/**
 * Report what an erasure did in the three groups the backend documents (F59),
 * so the admin can check counts rather than trusting a bare "success".
 * Zero counts are omitted; when nothing changed we say so plainly.
 */
function summarizeCleanedData(removed: ICleanUserDataResult['removed']): string {
  const map = removed ?? {};
  const erased = erasedPhrases(map);
  const detached = detachedPhrases(map);
  const redacted = redactedPhrase(map);

  if (erased.length === 0 && detached.length === 0 && !redacted) {
    return 'This user had no data to remove. The account is unchanged.';
  }

  const sentences: string[] = [];
  if (erased.length > 0) {
    sentences.push(`Erased ${joinPhrases(erased)}.`);
  }
  if (detached.length > 0) {
    sentences.push(`Detached from the person but kept: ${joinPhrases(detached)}.`);
  }
  if (redacted) {
    sentences.push(`${redacted}.`);
  }
  sentences.push('The user account was kept.');
  return sentences.join(' ');
}

/**
 * Wipe a user's activity, submitted data, and scheduled actions while keeping
 * the account itself. The list shows an activity count per user, so the lists
 * and the cleaned user's detail are refetched once the backend confirms.
 */
export function useCleanUserData() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: number) => AdminUserApi.cleanUserData(userId),
    onSuccess: (result, userId) => {
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.lists() });
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.detail(userId) });
      // The erasure also emptied the user's rows in the Data browser and their
      // scheduled jobs (list, calendar, stat tiles).
      refreshErasedUserData(queryClient);

      notifications.show({
        title: 'User Data Cleaned',
        message: summarizeCleanedData(result.removed),
        icon: React.createElement(IconCheck, { size: '1rem' }),
        color: 'green',
        autoClose: 8000,
        position: 'top-center',
      });
    },
    onError: handleMutationError,
  });
}

/**
 * Start impersonating a user.
 *
 * The BFF route `/api/admin/users/{id}/impersonate` writes the JWT to an
 * httpOnly cookie before this mutation resolves. We never see, store, or
 * forward the token from JS — that's the whole point.
 *
 * After success we:
 *   1. Push the new state into the Zustand store with the response's
 *      `expires_in`. The store schedules a local TTL `setTimeout` so the
 *      banner disappears on its own when the JWT is no longer valid,
 *      even if the Mercure event for stop is missed.
 *   2. Hard-reload the page so React Query caches, hydration data, and
 *      any user-scoped derived state are rebuilt as the *target* user.
 *      This is the one reload we keep — switching effective identity
 *      while keeping cached data of the previous one is a recipe for
 *      bugs.
 */
export function useImpersonateUser() {
  const setActive = useImpersonationStore((s) => s.setActive);

  return useMutation({
    mutationFn: (userId: number) => AdminUserApi.impersonateUser(userId),
    onSuccess: (data) => {
      setActive({
        targetEmail: data.target_email,
        expiresInSec: data.expires_in,
      });

      notifications.show({
        title: 'Impersonation Started',
        message: `You are now impersonating ${data.target_email}`,
        icon: React.createElement(IconCheck, { size: '1rem' }),
        color: 'green',
        autoClose: 5000,
        position: 'top-center',
      });

      globalThis.location.reload();
    },
    onError: handleMutationError,
  });
}

/**
 * Stop the active impersonation session.
 *
 * Calls `/api/admin/users/stop-impersonate`, which:
 *   - tells Symfony to blacklist the impersonation JWT,
 *   - clears `sh_impersonate` (httpOnly) and
 *     `sh_impersonate_target_email` cookies on the response,
 *   - publishes an `impersonation-status` Mercure event so other open
 *     tabs / devices flip their banner without an extra round-trip.
 *
 * On success we clear the local store and reload — the next request
 * will carry the original admin's `sh_auth` cookie, exactly as if the
 * impersonation never happened.
 */
export function useStopImpersonate() {
  const clearImpersonation = useImpersonationStore((s) => s.clear);

  return useMutation({
    mutationFn: () => AdminUserApi.stopImpersonate(),
    onSuccess: () => {
      clearImpersonation();

      notifications.show({
        title: 'Impersonation Ended',
        message: 'You are back to your own session.',
        icon: React.createElement(IconCheck, { size: '1rem' }),
        color: 'green',
        autoClose: 4000,
        position: 'top-center',
      });

      globalThis.location.reload();
    },
    onError: handleMutationError,
  });
}
