/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type { IBaseApiResponse } from '../../types/responses/common/response-envelope.types';
import {
  type IActionCompareData,
  type IActionDetails,
  type IActionsListParams,
  type IActionsListResponse,
  type IActionStateData,
  type IActionTriggerLogsData,
} from '../../types/responses/admin';
import { type ICreateActionRequest, type IUpdateActionRequest } from '../../types/requests/admin/actions.types';
import type {
  IActionBundle,
  IActionBundleImportResult,
  IActionDryRunResponse,
  IDryRunActionRequest,
  IResumeActionRequest,
  TActionQueuedJobsDecision,
} from '../../shared';

export const AdminActionApi = {
  async getActions(params: IActionsListParams = {}): Promise<IActionsListResponse> {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.append('page', String(params.page));
    if (params.pageSize) searchParams.append('pageSize', String(params.pageSize));
    if (params.search) searchParams.append('search', params.search);
    if (params.sort) searchParams.append('sort', params.sort);
    if (params.sortDirection) searchParams.append('sortDirection', params.sortDirection);
    if (params.triggerTypeId) {searchParams.append("triggerTypeId", String(params.triggerTypeId));}
    if (params.dataTableId ) {searchParams.append("dataTableId", String(params.dataTableId)); }
    if (params.deleted) searchParams.append('deleted', params.deleted);

    const response = await permissionAwareApiClient.get<IBaseApiResponse<IActionsListResponse>>(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_GET_ALL, { params: Object.fromEntries(searchParams) });
    return response.data.data;
  },

  async getActionById(actionId: number): Promise<IActionDetails> {
    const response = await permissionAwareApiClient.get<IBaseApiResponse<IActionDetails>>(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_GET_ONE, actionId);
    return response.data.data; // backend returns same nested structure as list
  },

  /** One action bundle (`selfhelp/action-bundle` 3.0) with the given actions, their texts and references by name. */
  async exportActions(ids: number[]): Promise<IActionBundle> {
    const response = await permissionAwareApiClient.get<IBaseApiResponse<IActionBundle>>(
      API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_EXPORT,
      { params: { ids: ids.join(',') } },
    );
    return response.data.data;
  },

  /**
   * Creates new actions from a bundle, all or nothing. A refusal (`400 bundle_reference` / `bundle_invalid`) lists every
   * problem in `data.errors` with its `path`; a text in an unknown locale is left out and listed in `warnings`.
   */
  async importActions(bundle: IActionBundle): Promise<IActionBundleImportResult> {
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IActionBundleImportResult>>(
      API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_IMPORT,
      { bundle },
    );
    return response.data.data;
  },

  async createAction(payload: ICreateActionRequest): Promise<IActionDetails> {
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IActionDetails>>(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_CREATE, payload);
    return response.data.data;
  },

  /**
   * Update an action (a new version). A save with queued jobs answers 409
   * `queued_jobs_decision_required` until `payload.queued_jobs` says what happens to them; a change
   * of the allocation of a randomized action with assigned participants answers 409
   * `randomization_locked` until `payload.randomization_change` is `confirm`.
   */
  async updateAction(actionId: number, payload: IUpdateActionRequest): Promise<IActionDetails> {
    const response = await permissionAwareApiClient.put<IBaseApiResponse<IActionDetails>>(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_UPDATE, payload, actionId);
    return response.data.data;
  },

  /**
   * Mark an action deleted (it can be restored). With queued jobs the server answers 409
   * `queued_jobs_decision_required` until `queuedJobs` is `keep` or `cancel`.
   */
  async deleteAction(actionId: number, queuedJobs?: Exclude<TActionQueuedJobsDecision, 'apply_text'>): Promise<{ success: boolean }> {
    const response = queuedJobs === undefined
      ? await permissionAwareApiClient.delete(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_DELETE, actionId)
      : await permissionAwareApiClient.delete(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_DELETE, actionId, { data: { queued_jobs: queuedJobs } });
    return { success: response.status === 204 || response.status === 200 };
  },

  /** Bring a marked-deleted action back; 409 `name_taken` when a live action took the name. */
  async restoreAction(actionId: number): Promise<{ restored: true }> {
    const response = await permissionAwareApiClient.post<IBaseApiResponse<{ restored: true }>>(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_RESTORE, {}, actionId);
    return response.data.data;
  },

  async pauseAction(actionId: number): Promise<IActionStateData> {
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IActionStateData>>(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_PAUSE, {}, actionId);
    return response.data.data;
  },

  /** Resume; with overdue queued jobs the server answers 409 `overdue_decision_required` until `body.overdue` is `send` or `skip`. */
  async resumeAction(actionId: number, body: IResumeActionRequest = {}): Promise<IActionStateData> {
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IActionStateData>>(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_RESUME, body, actionId);
    return response.data.data;
  },

  /** What the current version would do for a participant and/or record version. Writes nothing. */
  async dryRunAction(actionId: number, body: IDryRunActionRequest): Promise<IActionDryRunResponse['data']> {
    const response = await permissionAwareApiClient.post<IActionDryRunResponse>(API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_DRY_RUN, body, actionId);
    return response.data.data;
  },

  /** What changed between two versions of an action. The versions list is `AdminRevisionHistoryApi.list('action', id)`. */
  async compareActionVersions(actionId: number, from: number, to: number): Promise<IActionCompareData> {
    const response = await permissionAwareApiClient.get<IBaseApiResponse<IActionCompareData>>(
      API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_COMPARE,
      actionId,
      { params: { from, to } },
    );
    return response.data.data;
  },

  /** What each trigger of the action planned, or why it did not (blocks are hidden for a blinded caller). */
  async getActionTriggerLogs(actionId: number, page = 1, pageSize = 20): Promise<IActionTriggerLogsData> {
    const response = await permissionAwareApiClient.get<IBaseApiResponse<IActionTriggerLogsData>>(
      API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_TRIGGER_LOGS,
      actionId,
      { params: { page, page_size: pageSize } },
    );
    return response.data.data;
  },
};
