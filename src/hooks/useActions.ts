/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The admin actions (contracts C3, C5, C10, C17): the list, one action, and every write the server
 * can ask a question about. A write the server answers with a question (`409
 * queued_jobs_decision_required`, `randomization_locked`, `overdue_decision_required`) shows no
 * error toast: the screen reads the question with `readActionDecision` and opens its dialog, then
 * sends the same request again with the answer.
 *
 * @module hooks/useActions
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconX } from '@tabler/icons-react';
import React from 'react';
import { AdminActionApi } from '../api/admin/action.api';
import { REACT_QUERY_CONFIG, refetchOnMountWhenInvalidated } from '../config/react-query.config';
import type { IActionsListParams, IActionsListResponse, IActionDetails } from '../types/responses/admin/actions.types';
import type { ICreateActionRequest, IUpdateActionRequest } from '../types/requests/admin/actions.types';
import type { IActionBundle, IDryRunActionRequest, TActionOverdueDecision, TActionQueuedJobsDecision } from '../shared';
import { PERMISSIONS } from '../types/auth/jwt-payload.types';
import { describeApiError, getApiErrorStatus, isApiErrorCode } from '../utils/api-error-texts';
import { downloadJsonFile, generateExportFilename } from '../utils/export-import.utils';
import { readActionDecision } from '../utils/action-decisions';
import { useRestoreMutation } from './mutations/useRestoreMutation';
import { useAuthUser } from './useUserData';

export const ACTION_QUERY_KEYS = {
    all: REACT_QUERY_CONFIG.QUERY_KEYS.ACTIONS_ALL,
    lists: () => [...ACTION_QUERY_KEYS.all, 'list'] as const,
    list: (params: IActionsListParams) => [...ACTION_QUERY_KEYS.lists(), params] as const,
    details: () => [...ACTION_QUERY_KEYS.all, 'detail'] as const,
    detail: (id: number) => [...ACTION_QUERY_KEYS.details(), id] as const,
    compare: (id: number, from: number, to: number) => [...ACTION_QUERY_KEYS.all, 'compare', id, from, to] as const,
    triggerLogs: (id: number, page: number, pageSize: number) => [...ACTION_QUERY_KEYS.all, 'trigger-logs', id, page, pageSize] as const,
};

/**
 * What an action write changes: the actions themselves, and, when it touches queued jobs or the
 * version, the jobs, the Needs attention items (a `paused_overdue` item closes by itself) and the
 * revision history. One invalidation per root.
 */
function invalidateAfterActionWrite(queryClient: QueryClient, { jobs }: { jobs: boolean }): void {
    void queryClient.invalidateQueries({ queryKey: ACTION_QUERY_KEYS.all });
    void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.REVISION_HISTORY_ALL });
    if (jobs) {
        void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SCHEDULED_JOBS_ALL });
        void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ATTENTION_ALL });
    }
}

function showFailure(title: string, error: unknown, fallback: string): void {
    notifications.show({
        title,
        message: describeApiError(error, fallback),
        color: 'red',
        icon: React.createElement(IconX, { size: 16 }),
    });
}

function showSuccess(title: string, message: string): void {
    notifications.show({
        title,
        message,
        color: 'green',
        icon: React.createElement(IconCheck, { size: 16 }),
    });
}

/** The list of actions. `deleted: 'include'` (holders of `admin.action.delete`) adds the marked-deleted ones. */
export function useActions(params: IActionsListParams = {}) {
    return useQuery<IActionsListResponse>({
        queryKey: ACTION_QUERY_KEYS.list(params),
        queryFn: () => AdminActionApi.getActions(params),
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
        refetchOnMount: refetchOnMountWhenInvalidated,
        placeholderData: keepPreviousData,
        // identity; keeps API shape
        select: (data) => data,
    });
}

/**
 * One action. A randomized action answers `403 arms_hidden` to a caller without
 * `admin.action.arms.read` (C10): the query errors without a retry and the screen says so
 * (`isApiErrorCode(error, 'arms_hidden', 403)`) instead of opening an editor.
 */
export function useActionDetails(actionId: number, { enabled = true }: { enabled?: boolean } = {}) {
    return useQuery<IActionDetails>({
        queryKey: ACTION_QUERY_KEYS.detail(actionId),
        queryFn: () => AdminActionApi.getActionById(actionId),
        enabled: enabled && !!actionId, // assumes IDs are positive
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
        refetchOnMount: refetchOnMountWhenInvalidated,
        retry: (failureCount, error) => {
            const status = getApiErrorStatus(error);
            return status === 403 || status === 404 ? false : failureCount < 1;
        },
    });
}

/**
 * Whether the caller is blinded for this action (C10, C19): it is randomized and the caller lacks
 * `admin.action.arms.read`. The list rows do not say whether an action is randomized; the answer is the
 * `403 arms_hidden` of the action's own detail, so the detail is read (the editor shares its cache
 * entry) and a caller who holds the right never asks. Not blinded until the answer is known.
 */
export function useActionArmsBlinded(actionId: number, { enabled = true }: { enabled?: boolean } = {}): boolean {
    const { permissionChecker } = useAuthUser();
    const canSeeArms = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_ACTION_ARMS_READ) ?? false;
    const details = useActionDetails(actionId, { enabled: enabled && !canSeeArms });
    return !canSeeArms && details.isError && isApiErrorCode(details.error, 'arms_hidden', 403);
}

export function useCreateAction() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (payload: ICreateActionRequest) => AdminActionApi.createAction(payload),
        onSuccess: () => {
            invalidateAfterActionWrite(qc, { jobs: false });
            showSuccess('Action created', 'The action was created successfully.');
        },
        onError: (err: unknown) => showFailure('Create failed', err, 'Failed to create action'),
    });
}

/** Downloads one action bundle with the given actions. */
export function useExportActions() {
    return useMutation({
        mutationFn: (ids: number[]) => AdminActionApi.exportActions(ids),
        onSuccess: (bundle) => {
            downloadJsonFile(bundle, generateExportFilename('actions'));
            showSuccess('Actions exported', `${bundle.actions.length} action${bundle.actions.length === 1 ? '' : 's'} in the bundle.`);
        },
        onError: (err: unknown) => showFailure('Export failed', err, 'The actions could not be exported.'),
    });
}

/**
 * Imports an action bundle (new actions, all or nothing). A refusal is not toasted: the import dialog lists every
 * problem of it (`bundleProblemsOf`).
 */
export function useImportActions() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (bundle: IActionBundle) => AdminActionApi.importActions(bundle),
        onSuccess: (result) => {
            invalidateAfterActionWrite(qc, { jobs: false });
            showSuccess('Actions imported', `${result.imported} action${result.imported === 1 ? '' : 's'} created.`);
        },
    });
}

/**
 * Save an action. The payload may carry the answers `queued_jobs` and `randomization_change`; a
 * question from the server (see `readActionDecision`) is not toasted, the caller opens its dialog.
 */
export function useUpdateAction(actionId: number) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (payload: IUpdateActionRequest) => AdminActionApi.updateAction(actionId, payload),
        onSuccess: () => {
            invalidateAfterActionWrite(qc, { jobs: true });
            showSuccess('Action updated', 'The action was updated successfully.');
        },
        onError: (err: unknown) => {
            if (readActionDecision(err) === null) {
                showFailure('Update failed', err, 'Failed to update action');
            }
        },
    });
}

interface IDeleteActionVariables {
    actionId: number;
    /** The answer to `409 queued_jobs_decision_required`: `keep` or `cancel` (a delete never applies texts). */
    queuedJobs?: Exclude<TActionQueuedJobsDecision, 'apply_text'>;
}

/** Mark an action deleted (C3). It can be restored. A question about queued jobs is not toasted. */
export function useDeleteAction() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ actionId, queuedJobs }: IDeleteActionVariables) => AdminActionApi.deleteAction(actionId, queuedJobs),
        onSuccess: () => {
            invalidateAfterActionWrite(qc, { jobs: true });
            showSuccess('Action deleted', 'The action was marked as deleted. It can be restored with "Show deleted".');
        },
        onError: (err: unknown) => {
            if (readActionDecision(err) === null) {
                showFailure('Delete failed', err, 'Failed to delete action');
            }
        },
    });
}

/** Bring a marked-deleted action back (C3); `409 name_taken` says which live action holds the name. */
export function useRestoreAction() {
    return useRestoreMutation<number>({
        kindLabel: 'Action',
        restore: (actionId) => AdminActionApi.restoreAction(actionId),
        invalidate: [ACTION_QUERY_KEYS.all, REACT_QUERY_CONFIG.QUERY_KEYS.REVISION_HISTORY_ALL],
    });
}

/** Pause an action: it plans nothing until it is resumed (C5). */
export function usePauseAction() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (actionId: number) => AdminActionApi.pauseAction(actionId),
        onSuccess: () => {
            invalidateAfterActionWrite(qc, { jobs: true });
            showSuccess('Action paused', 'The action plans nothing until it is resumed.');
        },
        onError: (err: unknown) => showFailure('Could not pause the action', err, 'The action could not be paused.'),
    });
}

interface IResumeActionVariables {
    actionId: number;
    /** The answer to `409 overdue_decision_required`: run the jobs that fell due now, or skip them. */
    overdue?: TActionOverdueDecision;
}

/** Resume a paused action. Jobs that fell due meanwhile make the server ask (`readActionDecision` → `overdue`). */
export function useResumeAction() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ actionId, overdue }: IResumeActionVariables) =>
            AdminActionApi.resumeAction(actionId, overdue ? { overdue } : {}),
        onSuccess: () => {
            invalidateAfterActionWrite(qc, { jobs: true });
            showSuccess('Action resumed', 'The action plans again.');
        },
        onError: (err: unknown) => {
            if (readActionDecision(err) === null) {
                showFailure('Could not resume the action', err, 'The action could not be resumed.');
            }
        },
    });
}

/**
 * Run the planner for an action without writing anything: which blocks and jobs it would plan for
 * a participant (`user_id`), a record (`record_ref`) or both. Nothing is saved.
 */
export function useDryRunAction(actionId: number) {
    return useMutation({
        mutationFn: (body: IDryRunActionRequest) => AdminActionApi.dryRunAction(actionId, body),
        onError: (err: unknown) => showFailure('The dry run failed', err, 'The dry run could not be done.'),
    });
}

/** What changed between two versions of an action. `403 arms_hidden` for a blinded caller of a randomized action. */
export function useActionCompare(actionId: number, from: number | null, to: number | null) {
    return useQuery({
        queryKey: ACTION_QUERY_KEYS.compare(actionId, from ?? 0, to ?? 0),
        queryFn: () => AdminActionApi.compareActionVersions(actionId, from as number, to as number),
        enabled: actionId > 0 && from !== null && to !== null,
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
        retry: false,
    });
}

/** What each trigger of the action did: the time, the record version, the action version, the outcome. */
export function useActionTriggerLogs(actionId: number, page = 1, pageSize = 20, { enabled = true }: { enabled?: boolean } = {}) {
    return useQuery({
        queryKey: ACTION_QUERY_KEYS.triggerLogs(actionId, page, pageSize),
        queryFn: () => AdminActionApi.getActionTriggerLogs(actionId, page, pageSize),
        enabled: enabled && actionId > 0,
        ...REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME,
        placeholderData: keepPreviousData,
    });
}
