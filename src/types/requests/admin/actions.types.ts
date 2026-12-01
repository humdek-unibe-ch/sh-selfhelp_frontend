/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IActionTriggerConfig, TActionQueuedJobsDecision, TActionRandomizationMode } from '../../../shared';

export type TActionStopRuleKind = 'form_finished' | 'group_left' | 'date';

export interface IActionStopRule {
    kind: TActionStopRuleKind;
    data_table_id?: number;
    group_id?: number;
    /** UTC ISO 8601 when kind is `date`. */
    at?: string;
}

export interface IActionTranslationRequest {
  translation_key: string;
  id_languages: number;
  content: string;
}

/**
 * Structured shape of the action scheduling config produced by
 * `ActionConfigBuilder`. Every field is optional because the builder edits a
 * partially-filled JSON document (and a raw JSON editor tab can hold any
 * subset while the admin types). The interfaces mirror the keys the builder
 * and backend read; they replace the previous `any` config typing.
 */
export interface IActionNotificationConfig {
  notification_types?: string;
  recipient?: string;
  subject?: string;
  body?: string;
  attachments?: string[];
  redirect_url?: string;
}

export interface IActionScheduleTimeConfig {
  job_schedule_types?: string;
  send_after?: number;
  send_after_type?: string;
  send_on?: string;
  send_on_day?: string;
  send_on_day_at?: string;
  custom_time?: string;
  valid?: number;
  valid_type?: string;
  field_key?: string;
  offset_amount?: number;
  offset_unit?: 'minutes' | 'hours' | 'days' | 'weeks';
  direction?: 'before' | 'after';
  at_time?: string;
}

export interface IActionReminderConfig {
  /** Stable key from the server (C17); never invented client-side. */
  key?: string;
  condition?: string;
  on_job_execute?: { condition?: string };
  schedule_time?: IActionScheduleTimeConfig;
  notification?: IActionNotificationConfig;
}

export interface IActionJobConfig {
  key?: string;
  job_name?: string;
  job_type?: string;
  condition?: string;
  on_job_execute?: { condition?: string };
  schedule_time?: IActionScheduleTimeConfig;
  notification?: IActionNotificationConfig;
  reminders?: IActionReminderConfig[];
  job_add_remove_groups?: string[];
  reminder_form_id?: string;
  /** Config for a plugin job type (C12). Validated against the plugin's `config_schema`. */
  plugin_config?: Record<string, unknown>;
}

export interface IActionBlockConfig {
  key?: string;
  block_name?: string;
  condition?: string;
  jobs?: IActionJobConfig[];
}

export interface IActionConfig {
  blocks?: IActionBlockConfig[];
  stop_rules?: IActionStopRule[];
  randomization_mode?: TActionRandomizationMode;
  randomize?: boolean;
  repeat?: boolean;
  repeat_until_date?: boolean;
  target_groups?: boolean;
  overwrite_variables?: boolean;
  clear_existing_jobs_for_action?: boolean;
  clear_existing_jobs_for_record_and_action?: boolean;
  condition?: string;
  randomizer?: { even_presentation?: boolean; random_elements?: number };
  selected_target_groups?: string[];
  selected_overwrite_variables?: string[];
  repeater?: { occurrences?: number; frequency?: string; daysOfWeek?: string[]; daysOfMonth?: string[] };
  repeater_until_date?: {
    deadline?: string;
    schedule_at?: string;
    repeat_every?: number;
    frequency?: string;
    daysOfWeek?: string[];
    daysOfMonth?: string[];
  };
}

export interface ICreateActionRequest {
  name: string;
  id_action_trigger_types: number | string; // matches backend create_action schema
  /** The table a record trigger listens to; required for those triggers, not allowed for the others (C5). */
  id_data_tables?: number | null;
  /** Settings of a trigger that does not listen to a table (C5). */
  trigger_config?: IActionTriggerConfig | null;
  config?: IActionConfig; // JSON object built from schema
  translations?: IActionTranslationRequest[]; // optional translations array
}

export interface IUpdateActionRequest {
  name?: string;
  id_action_trigger_types?: number | string;
  config?: IActionConfig;
  id_data_tables?: number | null;
  trigger_config?: IActionTriggerConfig | null;
  /** The answer to `409 queued_jobs_decision_required`: what happens to the jobs already queued (C5). */
  queued_jobs?: TActionQueuedJobsDecision;
  /** The answer to `409 randomization_locked`: the person confirmed the change of the allocation (C5, C17). */
  randomization_change?: 'confirm';
  translations?: IActionTranslationRequest[]; // optional translations array
}


