/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
Admin Actions module

Structure:
- `actions-page/ActionsPage.tsx` — paginated table with search, create, edit, delete
- `action-form-modal/ActionFormModal.tsx` — 80% modal with visual builder
- `action-config-builder/ActionConfigBuilder.tsx` — schema-inspired builder using Mantine controls and existing Condition Builder
- `delete-action-modal/DeleteActionModal.tsx` — confirmation modal requiring exact action name; the delete only marks the action (it can be restored with "Show deleted")
- `action-triggers/` — trigger picker and its payload (record triggers, group joined / left, registered, inactive N days, time with weekdays)
- `action-stop-rules/` — stop rules builder (form finished, group left, date in UTC)
- `action-randomization/` — randomization mode (sticky / per trigger) and the summary with the seed and a copy button
- `action-schedule/` — the schedule "relative to a date in the record" (field of the table, offset, before / after, time of day)
- `action-form-modal/action-save-flow.ts` — the answers a save may need: `409 randomization_locked` (arm-lock dialog), then `409 queued_jobs_decision_required` (keep / cancel / apply text), each resent with the choice
- `decisions/` — the dialogs of those questions and of resume with overdue jobs
- `action-dry-run/`, `outcome-tree/` — dry run for a user or record and the outcome tree (also used by the trigger log)
- `action-versions/` — version history and compare (the shared `RevisionHistoryModal`)
- `action-trigger-logs/` — one row per trigger with its outcome tree
- `action-state/` — pause / resume from the list, with the overdue question

Blocks, jobs and reminders keep the `key` the server gave them; the editor sends keys back unchanged and never invents one. Callers without `admin.action.arms.read` see "Hidden (randomized)" for randomized actions and cannot open them.

APIs used are centralized in `src/config/api.config.ts` as ADMIN_ACTIONS_*.


