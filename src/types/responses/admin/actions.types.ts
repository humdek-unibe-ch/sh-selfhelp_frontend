/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IActionConfig } from '../../requests/admin/actions.types';
import type { IAction, IActionsPagination, ITriggerOutcome } from '../../../shared';
import type { TDeletedFilter } from '../../common/deleted.types';

export interface IActionTranslationResult {
  id: number;
  translation_key: string;
  content: string;
  created_at: string;
  updated_at: string;
  language: {
    id: number;
    locale: string;
    language: string;
  };
}

export interface IActionTranslationsResult {
  created: IActionTranslationResult[];
  updated: IActionTranslationResult[];
}

/**
 * An action as the admin API answers it: the shared contract `IAction` (`action.json`), with the config and the
 * translation results typed for the editor.
 */
export interface IActionDetails extends Omit<IAction, 'config' | 'translations'> {
  config: IActionConfig | null;
  translations?: IActionTranslationsResult | null;
}

export interface IActionsListResponse {
  actions: IActionDetails[];
  pagination: IActionsPagination;
}

export interface IActionsListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: 'name' | 'created_at' | 'updated_at';
  sortDirection?: 'asc' | 'desc';
  triggerTypeId?: string;
  dataTableId?: string;
  /** For holders of `admin.action.delete`: `include` lists marked-deleted actions too (C3). */
  deleted?: TDeletedFilter;
}

/** `POST /admin/actions/{id}/pause` and `/resume`: whether it is paused now and its current version. */
export interface IActionStateData {
  id: number;
  paused_at: string | null;
  version: number;
}

/** One trigger of an action and what it planned, or why it did not (`GET /admin/actions/{id}/trigger-logs`). */
export interface IActionTriggerLogItem {
  id: number;
  /** The version of the action the trigger ran on, `action:<id>@v<n>`. */
  action_ref: string;
  /** The record version that triggered it, `record:<id>@v<n>`; null for a trigger without a record or after an erase. */
  record_ref: string | null;
  id_users: number | null;
  trigger: string;
  occurred_at: string;
  plan_job_id: number | null;
  outcome: ITriggerOutcome;
}

export interface IActionTriggerLogsData {
  items: IActionTriggerLogItem[];
  total: number;
  page: number;
  page_size: number;
}

/** One part that differs between two versions of an action (`GET /admin/actions/{id}/compare`). */
export interface IActionVersionChange {
  /** Stable key of the part: `name`, `trigger`, `table`, `trigger_config`, `config`, `paused`, `translation:<key>`. */
  part: string;
  label: string | null;
  language_id: number | null;
  before: string | null;
  after: string | null;
}

export interface IActionCompareData {
  from_version: number;
  to_version: number;
  current_version: number;
  changes: IActionVersionChange[];
}


