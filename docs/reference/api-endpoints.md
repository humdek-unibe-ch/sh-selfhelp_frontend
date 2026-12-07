/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# API Endpoints Reference

Audience: Developers and integrators.
Status: active.
Applies to: SelfHelp2 Next.js frontend.
Last verified: 2026-12-04.
Source of truth: Controllers, JSON schemas, route definitions, and exported types in this repository.

> **Routing.** All endpoints are reached by the browser through the
> Next.js BFF proxy at `/api/*`, which forwards to Symfony at
> `/cms-api/v1/*`. The Symfony paths are listed below for reference;
> never call them directly from the browser. See
> [`docs/developer/ssr-bff-architecture.md`](../developer/ssr-bff-architecture.md)
> for the full lifecycle.

## Authentication Endpoints

| Method | Endpoint (Symfony)        | BFF route (browser-facing)              | Description                                            |
|--------|---------------------------|-----------------------------------------|--------------------------------------------------------|
| POST   | `/auth/login`             | `/api/auth/login`                       | User login with credentials. BFF sets `sh_auth` + `sh_refresh` httpOnly cookies; tokens are scrubbed from the response body. |
| POST   | `/auth/verify-2fa`        | `/api/auth/verify-2fa`                  | Verify 2FA code (uses `localStorage` `pending2FA` key only) |
| POST   | `/auth/refresh-token`     | `/api/auth/refresh` (proxy-only)        | Silent refresh — invoked by `src/proxy.ts` and the BFF retry loop, never by the browser directly. |
| POST   | `/auth/set-language`      | `/api/auth/set-language`                | Update language preference. New tokens (if returned in body) are converted to cookies by `rotateCookiesFromBodyIfPresent()`. |
| POST   | `/auth/logout`            | `/api/auth/logout`                      | User logout (clears `sh_auth` + `sh_refresh`).         |
| GET    | _(Mercure hub, dynamic)_  | `/api/auth/events` _(SSE)_              | Browser opens an `EventSource` to this BFF route. It reads `sh_auth` (none: a visitor, served the public topic only), asks Symfony for the Mercure discovery payload (`hubUrl`, `impersonationTopic`, `systemUpdateTopic`, `syncTopics`, `token`), and pipes the upstream `text/event-stream` straight to the client. `useAclEventStream` invalidates `['user-data']` when `changed` carries the `acl` tag, which cascades into the navigation / page-content caches, and maps other `changed` tags to query invalidations ([live-sync.md](../developer/live-sync.md)). |

## Page Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/pages/{keyword}` | Get public page content |
| GET | `/admin/pages` | Get all admin pages |
| POST | `/admin/pages` | Create new page |
| PUT | `/admin/pages/{keyword}` | Update page |
| DELETE | `/admin/pages/{keyword}` | Delete page |

## Section Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/pages/{keyword}/sections` | Get page sections |
| POST | `/admin/pages/{keyword}/sections` | Create page section |
| PUT | `/admin/sections/{id}` | Update section |
| DELETE | `/admin/sections/{id}` | Delete section |
| POST | `/admin/pages/{keyword}/sections/{parentId}/sections/create` | Create child section |

## User Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/users` | Get all users |
| POST | `/admin/users` | Create user |
| PUT | `/admin/users/{id}` | Update user |
| DELETE | `/admin/users/{id}` | Delete user |
| POST | `/admin/users/{id}/block` | Block/unblock user |

## Group & Permission Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/groups` | Get all groups |
| POST | `/admin/groups` | Create group |
| PUT | `/admin/groups/{id}` | Update group |
| GET | `/admin/groups/{id}/acls` | Get group ACLs |
| PUT | `/admin/groups/{id}/acls` | Update group ACLs |

## Registration Codes

Invitation codes required for user registration when the `register` style has `open_registration = '0'`. Each code is bound to a group; once consumed during registration the new user is added to that group. Managed under **User Management → Registration Codes** in the admin navbar.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/admin/registration-codes`          | List registration codes (paginated). Supports `search`, `id_groups`, `status` (`available` \| `used`), `sort` (`created_at` \| `consumed_at`), `sortDirection`, `page`, `pageSize`. Response includes `codes`, `pagination`, and a `config` object (`{ generate_min, generate_max }`) that drives the generate form bounds — do not hardcode these on the frontend. |
| POST   | `/admin/registration-codes/generate` | Bulk-generate registration codes. Body: `{ count: number, id_groups: number }`. `count` must be within `config.generate_min`–`config.generate_max`. Code length (8 chars, alphanumeric) is fixed server-side. Returns 422 with a human-readable `error` string when the table capacity would be exceeded or `count` is out of range. |
| GET    | `/admin/registration-codes/export`   | Export all matching codes as CSV. Accepts the same filters as the list endpoint (`search`, `id_groups`, `status`) but returns all rows without pagination. Response is `text/csv`. |

Permissions: `admin.registration_code.read`, `admin.registration_code.create`.

## Data Browser

Browse and manage form-submission data per table under **Data Management** in the admin navbar. Tables are created implicitly by the backend (a form section is created, or data is first written) — there is no create endpoint. Frontend reads tables by name and drives all delete/export from `DataAdminPage` + `SingleDataTable`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/admin/data/tables` | List data tables the current user can access. |
| GET    | `/admin/data` | Get rows for a table. Query: `table_name` (required), `user_id`, `exclude_deleted`, `language_id`. |
| GET    | `/admin/data/tables/{name}/columns` | List columns (`{ id, name }`) for a table. |
| GET    | `/admin/data/tables/{name}/column-names` | List column names only. |
| DELETE | `/admin/data/records/{recordId}` | Delete one row. **Requires** `?table_name=<name>`. |
| DELETE | `/admin/data/tables/{name}/columns` | Delete columns. Body: `{ columns: string[] }`. |
| DELETE | `/admin/data/tables/{name}` | Delete an entire table. |
| GET    | `/admin/data/tables/{name}/export` | Export one table. Query: `format` (`csv` \| `json`), plus the same `user_id` / `language_id` / `exclude_deleted` filters as the rows endpoint. **Returns a raw blob** (`text/csv` or `application/json`), **not** the standard envelope. |
| POST   | `/admin/data/tables/bulk-export` | Export several tables as a single ZIP. Body: `{ table_names: string[], format: 'csv' \| 'json', user_id?, language_id?, exclude_deleted? }`. **Returns an `application/zip` blob**, not the envelope. |

Permissions: `admin.data.read`, `admin.data.delete`, `admin.data.delete_columns`. Export endpoints reuse `admin.data.read`.

> **Blob contract:** the two export endpoints (and `/admin/registration-codes/export`) are the data endpoints that bypass the Symfony `{status,message,data,...}` envelope. The browser reads them with axios `responseType: 'blob'` and triggers the download via `downloadBlobFile()` in `src/utils/export-import.utils.ts`. Do not try to unwrap `response.data.data` for these.

## Entry Lists and Data Views

Core 0.1.44 and later. Used by the `entry-form-list` and `data-view` styles; the server decides access per request (page, section, ownership, table grant), so the BFF routes need no route permission. Writes go through the ordinary form endpoints (`POST /forms/submit`, `PUT /forms/update` with `update_based_on.record_id` and `expected_version`, `DELETE /forms/delete`). Contract: backend `docs/reference/api/22-form-lists.md`; helpers and types: `@selfhelp/shared` `API_ENDPOINTS.LISTS`, `formListState`, `formListErrors`.

| Method | Endpoint (Symfony) | Description |
| --- | --- | --- |
| GET | `/lists/{section_id}/state` | The list for the URL state (`<key>.page`, `.q`, `.sort`, `.f.<id>`, `.record`, `.mode`), plus `page_id` and `language_id`. A refusal carries a stable `data.reason` (`login_required`, `operation_disabled`, `invalid_list_parameter`, ...) the list explains (`getFormListFailure`). |
| POST | `/lists/{section_id}/records/{record}/actions/{action}` | Runs one configured quick action on one record. |
| GET | `/lists/{section_id}/records/{record}/history` | Saved versions of a record (paged). |
| GET | `/lists/{section_id}/records/{record}/versions/{version}` | One saved version. |
| GET | `/lists/{section_id}/records/{record}/compare` | Field by field difference of two versions. |
| POST | `/lists/{section_id}/records/{record}/restore` | Restores an older version as a new one; `422 restore_blocked` names what blocks it. |
| GET | `/lists/{section_id}/records/{record}/versions/{version}/files/{field_key}` | Downloads a file an earlier version held (opened as a link, not fetched as JSON). |

A stale update, delete, quick action or restore answers `409`; the envelope's `data` is `{ reason: 'stale_version', record_id, expected_version, current_version }` (`getFormStaleVersion`).

## Actions, Jobs, History and Restore (core 0.2.0)

Added with the December-2026 revision wave. The exact permission of each route is in `API_CONFIG.ENDPOINTS` (`src/config/api.config.ts`), which `src/config/__tests__/api-route-contract.test.ts` checks against the backend route export. Contract: backend `docs/reference/api/14-admin-actions.md`.

| Method | Endpoint (Symfony) | Description |
| --- | --- | --- |
| PUT / DELETE | `/admin/actions/{id}` | Update or delete (mark deleted) an action. A queued-jobs question answers `409 queued_jobs_decision_required` (resend `queued_jobs`: `keep`, `cancel`, `apply_text`; delete takes `keep` or `cancel`); a change of the allocation of a randomized action answers `409 randomization_locked` (resend `randomization_change: "confirm"`). |
| POST | `/admin/actions/{id}/pause`, `/resume` | Resume with overdue queued jobs answers `409 overdue_decision_required` (resend `overdue: send` or `skip`). |
| POST | `/admin/actions/{id}/dry-run` | The outcome tree for a user or a record; writes nothing. |
| GET | `/admin/actions/{id}/history`, `/compare`, `/trigger-logs` | Version history, comparison and the trigger log; `403 arms_hidden` without `admin.action.arms.read`. |
| POST | `/admin/{kind}/{id}/restore` | Restores a mark-deleted page, asset, asset folder, group, role, CMS app, action, data table or column (`/admin/data/tables/{id}/columns/{column}/restore`); `409 name_taken` carries `data {code, kind, name}`. List routes take `?deleted=only\|include` for holders of the delete right. |
| POST | `/admin/data/tables/{id}/erase` | Erases the content of a table; `confirm_name` must equal the table name (`400 confirm_name_mismatch`). |
| POST | `/admin/data/tables/{id}/records/{record}/exclude`, `/include` | Excludes a record from analysis (reason required) or includes it again. |
| GET | `/admin/{groups\|roles\|assets}/{id}/history`, `/admin/pages/{id}/access-history`, `/admin/users/{id}/memberships/history` | The revision journal of one item (`page`, `page_size`). |
| GET | `/admin/users/{id}/timeline` | The participant timeline (`from`, `to`, `kinds`, `cursor`, `limit`). |
| POST | `/admin/users/{id}/test-clock` | Moves the clock of a test participant (`advance` or `reset`). |
| POST | `/admin/scheduled-jobs/{id}/resolve-delivery` | Closes a job whose delivery is unknown: `sent` or `resend` (`409 job_redacted` for `resend` of a redacted job). |
| GET / POST | `/admin/attention`, `/admin/attention/{id}/resolve` | The Needs attention list and its open count; resolving needs a note. |
| GET | `/users/managed` | The participants the caller manages (`form.on_behalf`); feeds the on-behalf picker. |

## Asset Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/assets` | Get all assets |
| POST | `/admin/assets/upload` | Upload asset |
| DELETE | `/admin/assets/{id}` | Delete asset |

## AI / Section Generation

| Method | Endpoint                                     | Description |
|--------|----------------------------------------------|-------------|
| GET    | `/admin/ai/section-prompt-template`          | Returns the master prompt template (markdown, `Content-Type: text/markdown`) used by the "Copy AI prompt" button in the import-sections UI. The frontend sends `Accept: text/markdown` to opt into the markdown body. Mapped from `API_CONFIG.ENDPOINTS.ADMIN_AI_SECTION_PROMPT_TEMPLATE`. |
| POST   | `/admin/pages/{keyword}/sections/import`     | Import sections under a page from a JSON payload produced by the export flow. 422 responses are decomposed by `parseImportValidationErrors()` so the UI can highlight per-section / per-field problems. |
| POST   | `/admin/sections/{id}/sections/import`       | Import sections as children of an existing section. Same payload + error decomposition as the page-level variant. |

## Lookup Data

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/lookups` | Get all lookup data |
| GET | `/languages` | Get available languages |
| GET | `/frontend/css-classes` | Get available CSS classes |
| GET | `/frontend/groups-options` | Get groups for select fields |

## Cache Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/cache` | Get cache status |
| POST | `/admin/cache/clear` | Clear cache |
| POST | `/admin/cache/refresh` | Refresh cache |

---

**[Back to Main Guide](../archive/comprehensive-frontend-guide.md)**
