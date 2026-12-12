/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# Changelog

All user-visible changes to the SelfHelp frontend are tracked here.

Format: each release gets a `## vX.Y.Z` heading followed by grouped
bullets under **Added**, **Changed**, **Fixed**, and **Removed**.
No engineering diary, no implementation detail — that belongs in
`dev_log.md`. Architectural rationale belongs in
the architecture document `ssr-bff-architecture.md`.

## Unreleased

Release as **v0.3.0**: needs core 0.3.0 (`supports.core` `>=0.3.0 <0.4.0`) and
`@selfhelp/shared` 1.38.0.

### Removed
- The English label constants of the visitor components (`FORM_LIST_TEXT`,
  `ON_BEHALF_TEXT`); `noBuiltInLabels.test.ts` keeps them out.
- The language-independent literal guard (`language-independent-literal.test.ts`):
  there is no language that means "all" any more.
- The `option_labels` field and the `global_fields` of a section: the label of an
  option is a text of that option, and the five settings of a section are
  properties like the others.
- The unused `profile-link` account-menu chain (`getProfilePagesSSR`,
  `selectProfilePages`, and the SSR profile-pages prop on the site header). The
  signed-in account menu is always Profile and Log out.
- Mantine `*Alias` type aliases kept only for old imports.

### Changed
- Texts of sections and pages come from the text store (task
  `2026-12-04-text-store`, part 1). The section inspector has one language switch
  for all its texts; a language that has no text shows the default language's text
  greyed out, with a button that removes the text again. Languages are numbered
  from 1 and no value is "language independent": the five settings of a section
  (condition, data configuration, CSS, mobile CSS, debug) are ordinary
  properties, saved with `propertyFields` like the others. The label of an option
  is a text of the option (`options.<code>`) edited in the option grid; the code
  of a saved option is read-only, and a save that reuses a code earlier data used
  shows the notice "Option values already in use". The select, radio, combobox and
  segmented-control styles draw the label the server fills into every option, or
  the code. Section and page bundles are `selfhelp/section-bundle` and
  `selfhelp/page-bundle` version `3.0` (`properties` and `texts`); the six
  CMS-in-CMS bundles, the page examples and the section examples are converted,
  and an older bundle is refused. Needs the backend of this task and
  `@selfhelp/shared` 1.38.0 (installed from the sibling build until the release
  pins it).
- The page version comparison reads the new snapshot: a section's texts under
  `translations`, its properties under `properties`, the settings flat on the
  section, and the page's texts and properties under `page.fields` and
  `page.properties`; the language ids start at 1.
- `npm run validate:ai-examples` checks `3.0` bundles (envelope, `properties` and
  `texts`, the text keys of option items) and `scripts/refresh-style-schema-snapshot.mjs`
  refreshes the style schema snapshot from the backend's style audit.
  `npm run audit:cms-css` reads `list_row_css` as a plain property again.
  `scripts/build-cms-example-bundles.mjs` still writes the `2.0` shape and stops
  with a message until it is ported to `3.0`.
- The Translations screen lists a text of a section as one unit, however many pages
  show the section: a **Sections** kind in the filter, the export and the summary
  cards, **Open in editor** goes to the page the unit is listed under, and a save
  names the page it goes through.
- Every text of the editors goes through the one text input of the section
  inspector (task `2026-12-04-text-store`, part 5): column headers, control and
  choice labels, quick-action buttons and questions, slider marks, fields-map
  headers, action subjects and bodies, menu labels, the logo alt and asset alt
  texts. A new control or quick action gets a generated id; the id of a saved
  item is read-only. The visitor styles draw the labels the server fills in.
- The built-in visitor labels (entry lists, on-behalf picker, entry table, login,
  reset password and the other visitor styles) come from the system texts of
  `GET /texts/web` in the visitor's language (`useSystemText`), with the English
  text until they are loaded. Every visitor request names the visitor's language
  (`language_id`), so the server's messages arrive in it.
- Errors: the code is read from `error`, the text shown is the server's `message`
  (`getApiErrorText`, `getApiErrorCode`); a refused login shows the server's
  message in the visitor's language.
- The Translations screen opens on any one read right of the translation
  workbench, lists every kind (pages, sections, actions, menus, navigation
  settings, assets, records, plugin items, global values, system texts), offers
  the default language for system and global texts, and **Open in editor** goes
  to the System texts screen or the global values for those kinds.
- The mail texts on `sh-mail-config` and the nine update texts on
  `sh-mobile-config` are system texts shown in place, with their own language
  switch and **Save texts**; a body without its required link is refused with the
  server's message.
- Text-like values (`Q&amp;A`) show as characters and a value never keeps an
  event handler (`TextStyle`).
- Changed (refactor, task `2026-12-08-architecture-cleanup`, part 2): the five
  F576 `fetch` call sites go through `src/api/` (`plugins-manifest`,
  `live-preview`, `AuthApi.probeUserDataSession`); `IAclPage` lives in
  `src/types/`. No behaviour change.
- Group page-access type `IGroupPageAcl` matches the server
  (`page_id`, `page_keyword`, `page_url`, `acl_select`).
- The condition builder page picker maps pages by keyword only.
- Pins `@selfhelp/shared` **1.37.0** and removes leftover compatibility fallbacks
  from pre-0.2 contracts (legacy section-create response aliases, old auth-events
  bootstrap shape, deprecated field aliases and soft guards).
- Removes the retired field `meta` from every field and translation type and
  test fixture (a field value is `{ content }`), the scaffold keys
  `form_field_name` / `form_field_label`, the group ACL `page_type`, the lookup
  constants `STYLE_TYPE`, `PLUGINS` and `PAGE_ACTIONS` with their codes, and
  the rendering of child sections inside a radio style (options come from
  `radio_options`).
- `npm run test:golden` runs one Playwright worker on Windows, like
  `npm run test:access`: the single-threaded local backend timed out with
  parallel workers.

### Added
- The **Global values** screen (`/admin/global-values`, `admin.text.read`) in the
  System menu and the admin search: someone who may read texts but not pages can
  now open the global values and their history (read only without
  `admin.text.update`).
- The **System texts** screen (`/admin/system-texts`, `admin.text.read`): every
  built-in text grouped by area (server, web, mobile, mail) with its source in
  each language (built-in, inherited, changed); `admin.text.update` saves and
  resets overrides. Found by the admin search.
- The global values (`{{globals.<name>}}`) are edited on `sh-global-values` with
  their history.
- The **System texts** screen has a history button that lists every saved change
  of the overrides, with who and when (`GET /admin/texts/system/history`).
- A save on System texts, on the mail and app texts of the configuration pages
  and of the global values sends the text it showed (`seen_hash`). When someone
  else saved the same text first, nothing is saved: the screen says so, keeps
  your edits and offers **Reload texts** (**Reload values**), which reads the
  texts again and drops your edits (task `2026-12-11-text-store-history`).
- Actions: **Export** of the selected actions and **Import** of an action bundle
  (`admin.action.create`); a refused import of actions, menus or assets lists
  every problem with its path.
- History of menus and of the navigation settings.
- ESLint layer rules (`selfhelp/layers` in `eslint.config.mjs`, task
  `2026-12-07-structure-checks`): no `fetch` / default `axios` outside
  `src/api/` (and the server-side BFF doors), and `src/api/` / `src/utils/` /
  `src/types/` import no `src/app/components`. Today's six breaks are listed F576
  exceptions; the list only shrinks. See `docs/developer/architecture-layers.md`.
- A kept-alive QA stack for quick screen checks: `npm run e2e:up` starts the test
  backend (port 8100) and `next dev` (port 3100) and keeps them running,
  `npm run test:dev -- <specs>` runs specs against it without a reset, and
  `npm run e2e:down` stops it again. `e2e/utils/shots.ts` takes desktop and phone
  pictures when `SELFHELP_E2E_SHOTS` is set and fails a test that logs a console
  error. The kept-alive stack owns its own database, Redis database, live-sync
  topics and backend copy, so it runs beside `npm run test:golden` and the other
  profile runs, started or stopped in any order; simultaneous starts end with one
  stack, and `e2e:down` reports success only when everything stopped. See
  `docs/developer/e2e-profiles.md`.
- Comparing two page versions (or the draft with a version) now explains the
  change in plain words: a few sentences first ("Version 5 added Button “Save”
  to Card “Intro”."), then the page settings, the texts grouped per language,
  and one card per changed section with its place in the page, its style, a
  worded badge (Added, Removed, Changed, Moved) and each setting by its
  inspector title as Before and After. The older version is always Before.
  The JSON of both versions is a coloured line diff under "Technical details".
  The dialog uses the shared modal and no longer scrolls as a whole. Needs a
  backend that supports `include_page_json` on the compare endpoints; with an
  older backend the dialog shows the side-by-side text diff as before.
- Plugin styles get the code of the page's language (`page.locale`, for
  example `de-CH`) and the light/dark mode (`page.colorScheme`), so a plugin
  shows its own texts in the page's language and follows dark mode where the
  site theme does not reach. The SurveyJS survey follows the site language.
  Needs `@selfhelp/shared` with these fields (1.33.0 or later; 1.36.0 is pinned).
- The **Mobile app** configuration page (`sh-mobile-config`) groups its update
  texts (the system texts `mobile.update_*`) into two cards: "Update required
  screen" and "Update available hint" (same grouping as the mail texts).
- Configuration pages scroll again when they are longer than the window
  (`sh-mail-config`, `sh-mobile-config`).
- Collapsing and expanding a card that holds a code editor (for example
  Properties on `sh-cms-preferences`) no longer crashes the page. Collapsed
  sections everywhere keep their content mounted and only hide it.

### Fixed
- A screen reader no longer hears the key twice on a system text's "Reset to
  built-in" button ("Reset web.form_list.filter_any to built-in").
- The section inspector no longer shows "TYPE ID · UNDEFINED" and an empty
  "Type" cell, and Add Section no longer shows an empty badge beside a chosen
  style: the backend sends no style type, so the style types no longer declare
  one (B22).
- The translation hints of the admin editors ('has no text: visitors see …'),
  a new asset's alt and the Assets list name the CMS default language the
  server marks, not the first language; saving the CMS preferences refreshes it
  (B19, F631).
- The section inspector takes the CMS default language from `/languages`
  (`isDefault`), not from the CMS preferences, which restricted editors may not
  read (D261).
- Scheduled Jobs → job details: the body of an HTML email is readable in the
  dark colour scheme; it sat as light grey text on a fixed light background.
- A scheduled job's details no longer flash "Failed to load job details" while
  the job loads, nor "Scheduled Job ID: undefined" while the dialog fades out.
- Navigation → Export / import → Import takes the `3.0` menu bundles the core
  exports; it refused every current bundle as not `v2.0`.
- An import of a bundle of another version (for example a `2.0` page bundle)
  says why it is refused ('Only bundles of version "3.0" can be imported. …')
  instead of "Bad Request": a refusal whose message is only the HTTP reason
  phrase shows its `data.detail`.
- Configuration pages save a changed property again (for example the default
  language on CMS preferences): the editor wrote the change to language 1 while
  the save sends the value without a language, so the old value was sent.
- A new action, and a block, job or reminder added in the action editor, can
  be saved again: each gets its own key when it is created, so its mail
  subject and body are stored under that key. Before, their text keys named
  the position (`block_0.job_0.notification.subject`) and the server refused
  the save with `action_text_index_key`.
- A select field on a page shows its label as text again. Before, a label
  written in the rich editor showed its markup
  (`<p class="single-line-paragraph">…</p>`).
- The Translations screen edits an HTML system text (a mail body) in the rich
  editor, as the System texts screen does. Before, it used the single-line
  editor, which dropped the headings, paragraphs and the activation link, so
  the server refused every save.
- The Plugins admin safe-mode alert names `php bin/console selfhelp:safe-mode
  --disable` (the removed `selfhelp:plugin:safe-mode` command is gone).
- `npm run e2e:up` no longer opens console windows on Windows.
- Group page access: reopening the dialog after a save shows the saved Can see
  ticks again when the group was still in the React Query cache (the modal
  remounts on each open). Each page row also shows its public URL next to the
  keyword.
- The e2e harness leaves the backend's `test` cache usable after it removes the
  fixture plugin (no `QaLiveJobHandler does not exist` on the next backend run),
  no longer leaves a broken `.next/dev/types` behind that fails `next build`, and
  a profile's `next build` no longer type-checks the route types of a running
  `next dev` (on Windows a profile started beside `npm run e2e:up` failed to build).
- The page editor no longer says "Your editing session ended" when its lock is
  gone without an idle end (for example the release of the page before a reload
  reaching the server after the reloaded page took the lock). It asks for the lock
  again; only the server's `lock_idle_ended` answer ends the session.

### Changed
- Participant timeline: three tabs. "History" is the shared admin table, grouped
  by day, with each effect under its cause (even on a later day), long chains
  folded and the details of a line opened in place; its filters use the same card
  as the other admin lists (Type, Action, Date From, Date To, then Apply Filters,
  Reset and Refresh), and applied filters are in the address. "Coming up" lists
  what is waiting (soonest first) and marks a job that is due but has not run.
  "Did not happen" lists failed, skipped and cancelled messages and actions that
  planned nothing, each with the reason in a sentence. Both carry their count on
  the tab and ignore the history filters. The test clock sits in the title row.
- Admin: one back control on every screen opened from a list ("All users", "All
  apps", "All plugins"), left of the page title, as on the CMS app and survey
  screens.
- Admin: dropdowns and date pickers open docked to their field, at its width,
  like the admin search (participant pages unchanged).

### Fixed
- Actions: Save now asks for the subject and body of a reminder and for the
  group of an "Add group" or "Remove group" job. A new action shows its
  preselected trigger. "Reminder for" can be searched.
- Actions: the subject and body editors have a name for screen readers.
- The whole box of a rich text editor takes the click, not only its first lines.
- The dialogs that ask what to do with queued or overdue jobs no longer move
  their buttons when an option is chosen.
- A condition edited inside a form no longer says it is saved before the form is.
- Saving a user shows one success message instead of two.
- The section inspector no longer shows "TYPE ID · UNDEFINED".

## v0.2.1 — 2026-12-02

Requires core **0.2.0** and plugin API **0.3.0**; pins `@selfhelp/shared`
**1.34.0**.

### Added
- **Translations** screen (`/admin/translations`, Languages menu): summary of
  missing texts per language and kind, in-place editing with Save / Save changed,
  refusal messages, a queued-jobs choice when an action save touches planned jobs,
  a **pages to publish** panel with Publish, and **Export** / **Import** (XLIFF 1.2
  and CSV) with preview, conflict accept and apply. Opened with `admin.language.read`;
  writes and import-apply still use each item’s own right.
- Menu builder **History** on each item (navigation item revision history).

### Changed
- Pins `@selfhelp/shared` **1.34.0** (translation workbench types and endpoints; includes the plugin SDK of 1.33.0).
- **Translations** screen redesign: compact list (grouped by item, plain-text
  source) plus one editor panel that reuses each item’s own editor, live
  formatting/variable checks, Save and next (Ctrl+Enter), and import/export that
  show readable text and lock tags/variables in the file.
- **Translations** editors follow the server `format` (storage kind): plain input
  for `text` (menus, titles, codes), Monaco for `markdown`, rich/mention editors
  for `html`; live checks count formatting tags only for HTML.
- Cache tier `REAL_TIME` refetches when its screen opens (F472).

### Fixed
- The admin search finds every menu screen. Translations, CMS Apps, Pages, Menus,
  Registration Codes, Needs Attention and System Maintenance were missing; the
  search now comes from the screen registry, so a new screen cannot be left out.
- On narrow screens, Tab skips search and other controls in the closed admin sidebar.
- The Translations screen reloads its lists each time it opens, so a text edited
  in the page editor (or any other editor) meanwhile is listed without a page reload.

## v0.2.0 — 2026-11-28

Requires core **0.2.0** and plugin API **0.3.0**; pins `@selfhelp/shared`
**1.32.0**.

### Added
- **Participant timeline** (`/admin/users/<id>/timeline`, opened from the Users
  list and the user form): the story of one participant by day, with a card per
  kind of event, the chain record → jobs → reminders drawn as connectors
  (expand or collapse a chain), filters for kinds, action and dates, and endless
  scrolling. Events the caller may not see show as neutral muted cards.
- **Test participants**: a "Test participant" switch on the user form, a "Test"
  badge in the list and on the timeline, and the test clock ("Skip 1 day", "Skip
  1 week", "Reset clock" with the current offset).
- **Actions**: a trigger picker (record triggers, group joined / left, user
  registered, inactive for N days, time with weekdays), stop rules, the
  randomization mode with the summary, the seed and a copy button, the schedule
  "relative to a date in the record", pause and resume with the overdue question,
  a dry run with the outcome tree, version history and compare, and the trigger
  log. A save or a delete that touches queued jobs asks "keep, cancel or apply
  the new text" with the counts; a change to the allocation of a randomized
  action asks for confirmation first. People without the right to see arms read
  "Hidden (randomized)".
- **Scheduled jobs** show the action version (a link to its history), the record,
  the position, the arm, the reason and the status "skipped"; a redacted job
  reads "Content removed"; a job whose delivery is unknown can be marked as sent
  or sent again.
- **Needs attention** (`/admin/attention`, in the Automation menu): open and
  resolved problems with their cause, a link to the action, job or participant
  and "Mark as handled" with a note; a count on the dashboard that follows the
  live `attention` notice.
- **Show deleted and restore** on pages (the page tree), assets and folders,
  groups, roles, data tables and columns, CMS apps and actions, for holders of
  the delete right. Restore shows the server's text when the name is taken. Every
  delete dialog says that the item can be restored. A data table can be erased for
  good behind a typed-name confirmation.
- **History screens** for groups, roles, assets, memberships and page access, on
  one shared history list that shows the actor kind and "on behalf by"; the
  compare view of files shows thumbnails.
- **On-behalf entry**: a form that allows it shows a participant picker (search
  and paging, only the participants the caller manages) above the form; the
  record history shows who entered the record on behalf of whom.
- **Records**: "Exclude from analysis" (with a reason) and "Include again" in the
  data browser and the record history; the export dialog has switches for test
  participants and excluded records.
- **Clean user data** tells what was erased, what was detached and which scheduled
  jobs were cancelled or redacted, from the server's counts.

### Changed
- The page version "Delete" is now "Hide" (the version stays in the history).
- Page Delete and Publish follow the rights the server sends for the page, not the
  type of the page.
- The jobs list filters by action; the action version of a job is a link to the
  action's history.
- The example bundles (the CMS app templates of the gallery, the hero and the
  onboarding page) hold their image addresses, placeholders and date hints under
  each content language (`de-CH`, `en-GB`) and not under the language-independent
  row: the server no longer takes text there. The bundle script
  `scripts/build-cms-example-bundles.mjs` writes them that way, and
  `examples/README.md` states the rule for authors.

### Removed
- `impersonate_user_code` is no longer offered in the variable overrides of an
  action; a config that still contains it opens, and the entry is dropped on
  save.

## v0.1.79 — 2026-11-26

### Changed
- Pins the published `@selfhelp/shared` **1.31.0** (`package.json` and the
  lockfile).

### Fixed
- **Full-stack CI workflows create the backend `.env`.** `e2e-access`,
  `e2e-golden`, `lighthouse` and `visual-snapshots` copy the backend's
  `.env.default` to `.env` and run `composer install --no-scripts`, as the
  backend's own workflows do. The post-install `cache:clear` needs `.env` and
  reads API routes from the test database (`selfhelp_test_test`), which only
  exists after `test:reset-db`; it failed, and the `e2e-access` PR check
  could not start.
- **Release workflows give Vitest the backend route table.** `frontend-release`
  and `publish-verify` check out the backend's
  `docs/reference/access/api-routes.json` (backend `main` for a tag) and set
  `SELFHELP_BACKEND_DIR`, as `frontend-tests` does; without it the route
  contract test failed and no image was published for the tag.
- **Playwright jobs run on `ubuntu-24.04`.** GitHub's `ubuntu-latest` became
  Ubuntu 26.04 in November 2026, where Playwright 1.60.0 cannot install
  Chromium. `e2e-access`, the golden full-stack job and `visual-snapshots` are
  pinned until Playwright is raised (1.65 supports 26.04); the Linux visual
  baselines stay comparable.

### Added
- **Record history shows plugin writes.** A version a plugin wrote reads
  "via plugin" instead of failing to name its source.
- **Plugin host hooks UI (pairs with core 0.1.52).** Live sync applies each
  plugin's declarative `sync` map and `res:` page tags; the ACL watcher
  invalidates plugin `acl` entries. `PluginRuntime` exposes `sectionAnchor`,
  `resources.usage`, `settings.get` and `ui.ResourceUsageList`. The shared
  where-used list shows pages, actions, a hidden count and a delete warning.
  The roles plugin popup disables rows without `can_assign`. `content_ref`
  shows as "Content version" (or "unknown") in the data browser and history.
- **Action builder plugin jobs.** After the core job types, the builder loads
  action-plannable plugin types and draws a generated `SchemaConfigForm`
  (including viewable resource pickers) into `plugin_config`.
- **Plugin settings form** on the plugin detail page (secrets hint, omit
  untouched secrets, clear with `null`, env-overridden disabled).
- **Plugin JSON Logic operations** appear in the condition builder function
  list from enabled plugins' public manifest.
- **Plugin detail** shows dependencies and their state, `listens`, recurring
  jobs, and surfaces 409 dependency/conflict names.
- **F238 plugin-host rights:** execute vs manage vs purge gate the Plugins
  screen controls.
- **Collapsible admin sidebar.** The collapse button next to the logo (or
  Ctrl/Cmd+B) turns the sidebar into an icon rail; each section opens its
  pages and quick actions in a flyout on hover, click or keyboard. The choice
  is remembered.
- **Admin menu on narrow screens.** Below 768px a top bar with a menu button
  opens the admin sidebar, which closes again after picking a page.
- **Excel export of data tables.** The data screen's export menu and the bulk
  export offer Excel next to CSV and JSON (needs a backend with `format=xlsx`).
- **Plugin styles know their page.** `BasicStyle` draws plugin styles through
  `PluginStyleHost`, which passes `page` (`id`, `languageId`, `preview`,
  `routeParams`) next to `pageModal`.
- **Plugin styles can close their popup.** `BasicStyle` passes `pageModal`
  (`inModal`, `closeModal`) to plugin style components.
- **Plugin resource types on the role screen.** When an enabled plugin adds a
  data-access resource type, each role's menu offers "<Type> permissions".

### Fixed
- **Plugin admin pages wait for the user** before checking their permission,
  instead of flashing "No access".
- **The role screen's plugin resource types** refresh when a plugin is enabled
  or disabled (registry key `ADMIN_PLUGIN_RESOURCE_TYPES`).
- **A permission row put back as it was** no longer shows "Unsaved".
- **A plain file path with `..`** in a data cell is not linked (as inside JSON).
- **The impersonation banner no longer hides the bottom right corner.** While
  it shows, the page gets room at the bottom of the banner's height.

### Changed
- The checkboxes of every role permission matrix have an accessible name
  ("update <resource>").
- `supports.core` raised to `>=0.1.52 <0.2.0`; `requiredApiVersion` is `0.2.0`.

---

## v0.1.78 — 2026-11-24

**Language-independent sentinel via `@selfhelp/shared` 1.30.0**

Pairs with shared **1.30.0** and core **0.1.51**.

### Changed

- Pins the published `@selfhelp/shared` 1.30.0 (`package.json` and the lockfile).
- Property and “all languages” checks use `LANGUAGE_INDEPENDENT_ID` /
  `isLanguageIndependent` / `LANGUAGE_INDEPENDENT_LOCALE` instead of a bare `1`.
- Content-field defaults no longer invent language id 1 as English when the
  language list is empty.
- The column-labels editor (`FieldsMapField`) edits header labels per real
  language only; without a language it maps columns and writes no label.
- Version file links default `file_language` to `LANGUAGE_INDEPENDENT_ID`.
- An inline list form builds its prefill row on `LANGUAGE_INDEPENDENT_ID`.

## v0.1.77 — 2026-11-23

**Live sync follow-ups: idle resume, lock for delete/publish, typed fields**

Requires core **>=0.1.50** (`lock_idle_ended`, wider `GET …/lock`, delete/publish
respect another person's edit lock).

### Added

- After an idle lock ends, the editor offers **Continue editing** (take-over) instead of silently renewing.
- Callers who may only delete or publish a page see who is editing, with Delete/Publish/version-delete paused until the lock ends.

### Fixed

- Typed text in a translatable form field survives a live page refresh.
- After "Your editing session ended" the banner keeps offering **Continue editing** when the lock is read again (tab switch, lock notice) and nobody else holds the page; it no longer turns into "Start editing", which the server refuses once.
- A delete/publish caller whose first lock read fails is no longer left with disabled controls and no explanation: the page counts as free and the server still refuses with 409 `page_locked` if someone holds it.
- The tooltip of the paused Delete / Publish / Delete version controls says why (who is editing, or that your own session ended) instead of "Someone is editing this page" in every case.
- The `PageNavigationMembership` test has a 20 s limit, so a loaded full run no longer times out.
- `e2e-stack` keeps `--grep "live sync"` as one Playwright argument on Windows.
- `next build` no longer leaves a dirty `next-env.d.ts` in the working tree.

### Changed

- Page payloads use `@selfhelp/shared` `pageFromPayload` (local copy removed).
- Pins the published `@selfhelp/shared` 1.29.0 (`package.json` and the lockfile).

---

## v0.1.76 — 2026-11-20

**Live sync: open pages and lists follow changes made by others**

Requires core **>=0.1.49** (change notices, the access stamp and the page
`sync` block). This floor is also the first core with `fully_held` on role
items, which the asset and role pickers already read. The client uses the
`@selfhelp/shared` 1.28.0 sync module; `package.json` and the lockfile pin the
published 1.28.0.

**Added**

- Live sync. One stream per browser (one leader tab) now also serves visitors
  who are not signed in. A change notice (`changed`) names what changed; an open
  page, the menu, a list, the section inspector or an asset list reads that data
  again by itself within about a third of a second. A background tab only marks
  its data stale and reads it when you come back. See
  [docs/developer/live-sync.md](docs/developer/live-sync.md).
- Page editor: one person edits a page at a time. Opening a page you may
  change reserves it for you and keeps it while the editor is open; leaving
  gives it up. If someone else is editing, the page opens read-only with
  "<name> is editing this page" and a **Take over** button (with a
  confirmation). When your editing ends (someone took over, or 15 minutes
  without a change) the banner says why. User guide:
  [docs/user/page-editing-lock.md](docs/user/page-editing-lock.md).
- Page editor: every draft write sends the version of the draft it is based on.
  A save refused because the page changed elsewhere shows "This page was
  changed elsewhere", loads the latest draft and keeps what you typed in the
  open panel.
- A page whose content depends on the clock (a time-limited block, a scheduled
  condition) refreshes once at the moment the server names, without polling.
- When a change removes your access to the page you are on, a notice says so
  and the page stays until you leave it. When a form you typed into is removed,
  a notice says what you typed is no longer part of the page.
- Menus builder: **Max root items** on every menu tab (header, footer, drawer,
  bottom tabs); blank clears to unlimited. Badge and blocked-add copy mention
  raising the limit; soft over-limit keeps extras stored. User guide:
  [docs/user/menus.md](docs/user/menus.md).
- The admin menu search finds **Jobs Calendar** for users who may read
  scheduled jobs.
- The asset role pickers (upload, edit, folder access) show a role you do not
  fully hold disabled, with the text "You do not hold everything this role
  holds"; a role like that already on the asset stays ticked and cannot be
  removed. Needs core with `fully_held` on role items.
- The least-privilege walk opens the role form as `qa.roleupdate` (role
  editor without `admin.permission.read`).

**Changed**

- A page that is refreshed by live sync keeps what you typed: a record form
  keeps the text of a field you changed while the other fields follow the new
  stored values.
- A group or role change that affects you (new page, new right, lost right)
  updates the menu as well as the pages (F251). The access stamp every reply
  carries (`X-Acl-Stamp`, passed through the proxy) makes the client read your
  user data again when a group or role of yours changed.
- A page view is counted once per visit: the server render of a direct load or
  of an in-app navigation sends `X-Page-View: 1` together with the referrer.
  Prefetch, live refresh, language switch and preview never count a view.
- A group, role or data table that is created, renamed or deleted, and a page
  that is created, saved or deleted, refreshes the pickers of the section
  inspector (F56).
- The role form shows permission names for a role editor: the permission list
  endpoint opens for `admin.permission.read` or `admin.role.update`, and the
  client gate lets a call through when you hold any one of the rights an
  endpoint lists.
- The permissions guide now says page access for a group is one right,
  `select`. The release-manifest test names `@selfhelp/shared` 1.27.0, the
  version the package pins.

**Fixed**

- A quick action on a list row (Approve) followed at once by another (Delete)
  no longer fails with a version conflict: the row takes the version the first
  action wrote (F186).
- The asset bulk bar no longer offers actions from an outdated copy of a
  selected asset; a changed asset is read again, a deleted one leaves the
  selection (F121).
- A page that is only prefetched (a header-menu link in view, a hover) no
  longer counts a page view. Before, the view was claimed by the first page
  fetch of the request, and Next.js sends one such fetch for every link in
  view; now only the render of the page itself counts it.
- A page opened in the browser keeps its live-sync information (what it depends
  on and until when it is valid), so an open page and the page of a link you
  just followed update by themselves when someone changes them.

**Removed**

- Six unused API endpoint entries (`PAGES_RESOLVE`,
  `ADMIN_PAGES_GET_ALL_WITH_LANGUAGE`, `FORM_LIST_CURRENT_FILE`,
  `ADMIN_DATA_RECORD_COMPARE`, `ADMIN_DATA_RECORD_VERSION_FILE`,
  `PLUGINS_MANIFEST`) and a 403 branch in the API client that never ran
  (the backend does not send `error_type`). No behaviour change.

## v0.1.75 — 2026-11-19

**Roles and group access limited by what you hold; one read permission per admin area**

Requires core **>=0.1.48** (the renamed permissions). `@selfhelp/shared` stays
pinned at 1.26.0 until the release step after publishing.

**Added**

- The admin screens are one list, `src/config/admin-screens.ts` (label, path,
  menu group, the one read permission that opens each). The menu, the navigation
  search and the generated `docs/reference/admin-screens.json`
  (`npm run access:screens`) all draw from it; a test fails when the file is
  stale.
- Route contract test (`src/config/__tests__/api-route-contract.test.ts`): every
  `API_CONFIG.ENDPOINTS` entry is compared with the backend's generated route
  table (path, HTTP method from the call sites, permissions); CI checks out the
  backend for it. `docs/reference/permission-quick-reference.md` describes it.
- Least-privilege walk (`npm run test:access`, CI job `e2e-access` on pull
  requests that touch admin screens or access files, and on demand): restricted
  QA users sign in, open every admin screen from the menu, and the run fails on
  a write control shown without its right, a wrong menu, or any 400 or 403.
  See `docs/developer/e2e-profiles.md`.

**Changed**

- Roles list: **Edit**, the page / data table / group grant buttons and
  **Delete** are on or off per role, as the server says. A role whose rights you
  do not all hold (the full-access role too, unless you are the superuser) cannot
  be changed or deleted by you, and the disabled button says why.
- Role form: permissions are a grid, one row per area (Pages, Groups, Roles,
  Languages, plugin areas …) with the columns Read, Create, Update, Delete and
  Other. The search stays while you tick; hovering a box shows its description
  and key.
  A permission you do not hold yourself is locked. The read permission of an area
  is ticked and locked while another right of that area is ticked. Without
  `admin.role.permissions` the list is shown but cannot be changed, and Save
  waits until the role and the permission list are loaded.
- Refusals are shown with the server's own text: a role right you do not hold, a
  role you may not change or delete, a group or page whose access you may not
  change. The page-access dialog of a group you may not read says so instead of
  showing an empty list.
- Languages opens with `admin.language.read` (changes need
  `admin.language.update`), Unused sections with `admin.section.read`, the
  data-access audit with `admin.audit.read` and Live Preview with
  `admin.mobile_preview.read`. The menu and the navigation search show these
  entries by the same permissions.
- Admin screens show only what you may do: Languages (Add / edit / delete need
  `admin.language.update`), Actions, Cache and Scheduled jobs (execute, delete,
  bulk delete) hide controls whose right you lack; Groups and Roles show in the
  menu with their own read permission, without a users permission.
- Page editor: a page you may only read opens read-only with a banner saying
  why (no `admin.page.update`, or no update grant on that page). Add Section,
  moving, removing, Save, Publish, Delete Page and Delete Version are hidden and
  the fields are disabled. Uses the new `rights` of the page read, so it
  requires core **>=0.1.48**. Delete Version also needs
  `admin.page_version.delete`, now declared on its route.
- Delete section (for good) asks for `admin.page.delete`, the right the server
  checks; it asked for `admin.section.delete`, which only covers the Unused
  sections cleanup.
- The role grid's Page row no longer offers **insert**: the permission is gone
  in core 0.1.48 (it never granted anything).
- The role grid loses rows and boxes that granted nothing: Action translation
  (now part of Action read), version create and unpublish, user unblock (Block
  covers both directions) and CMS preferences update. The users screen shows
  Block / Unblock to holders of `admin.user.block`.
- User group/role links and the activation mail declare `admin.user.read` /
  `admin.user.update`; section reads, styles and page keywords declare their
  rights instead of none. The unused CMS preferences update call is removed (no
  such route exists).
- Importing sections and restoring sections from a version ask for
  `admin.page.update` (they change the page), no longer `admin.page.export`.
- A request refused by the app now says "You do not have permission to do this.
  It needs …" instead of listing every permission you hold.

**Fixed**

- Unused Sections is shown in the menu and the search to a role with only
  `admin.section.read`; before, it sat behind the asset right (F241). Every
  static menu entry now stands on its own read permission and a group shows when
  any of its entries is allowed.
- Controls shown without their right are hidden: Groups (Create Group, Edit and
  Delete group; Edit and Delete also need the per-group flag the server now
  sends, so a view-only group shows none), Roles (Create Role), Unused Sections
  (Delete and Delete All need `admin.section.delete`) and Menus (Create page
  here and Create child page need `admin.page.create`).
- Dead web declarations found by the route contract test are gone: the
  `/auth/user/username` call (no such route; the profile's name change is
  unchanged) and two unused endpoint entries.
- Saving a role's page / group / data-table access failed with
  "resource_type_id is required" once the role held grants of more than one
  type; ticking Create, Update or Delete now also ticks View.

**Removed**

- The permissions `admin.settings`, `admin.audit.view` and
  `admin.mobile_preview.view`; core renames or splits them, with no
  compatibility.

## v0.1.74 — 2026-11-18

**Access cleanup (groups see, roles edit)**

- Group page access is one right: a single **Can see** checkbox per page.
  Members who can see a page can use its forms. Requires core **>=0.1.47** and
  `@selfhelp/shared` **1.26.0** (`package.json` pin; leave `package-lock.json`
  for the release step after publishing, F151).
- Roles list recognises full access from `is_superuser` (not the name `admin`);
  that role can be renamed and cannot be deleted.
- Plugin admin pages open only for users who hold the permission the plugin
  declares for the page; the server checks it when the page is opened, not
  only in the menu.
- The asset picker finds the full-access role by `is_superuser`, not by the
  name `admin` (needs core **>=0.1.47**).
- Public form, validate and profile screens show only the intended API error
  text — never the HTTP reason phrase (`Bad Request`).

## v0.1.73 — 2026-11-18

**Admin editor polish**

- Page editor remembers the tree/inspector splitter width per device
  (localStorage).
- Shared field search at the top of the page and section inspectors (label,
  name and help text; Esc clears; `/` and Ctrl/Cmd+K focus).
- Admin sidebar header: SelfHelp logo on the left, compact preview and debug
  icon buttons on the right (no floating bug over the logo).
- CMS app scaffold wizard: mark Text / Text area fields as translatable, per-type
  help, and a *Needs setup* hint for Select, Radio, Image and Files. Requires
  core **>=0.1.46**.

## v0.1.72 — 2026-11-17

**Entry List with Form is its own form:** `entry-form-list` carries the form
fields; its input children are the form body and submits use
`section_id = <list id>`. The add-section dialog and drag-and-drop refuse
form-style sections under a list (`FORM_SECTION_STYLE_NAMES` from
`@selfhelp/shared` 1.25.0). List column/filter/quick-action editors still
offer the list's own inputs (or a foreign table's columns) by name.

Requires core **>=0.1.45**. Pairs with `@selfhelp/shared` 1.25.0: `package.json`
pins it; leave `package-lock.json` for the release step after publishing (F151).
Until 1.25.0 is on npm, verify with the local packed artifact
(`_artifacts/shared-1.25.0/`).

## v0.1.71 — 2026-11-13

**CMS app media and publish (F165–F166):** `FileInputStyle` shows stored files
with Replace/Remove and sends contract-4 ops; list cells use `{files:[…]}` with
`image` thumbnails; history shows image thumbnails and file downloads from
server historical-file URLs; scaffold wizard offers `with_status` and
`image`/`files`; news public cards/detail use `__url`/`__links` (HTML download
list drawn by the `text` style; list-file hrefs rewritten through the BFF;
nested `<a>` use the theme anchor colour and underline); public
surfaces use typed `fixed_filter` / published filters (not condition text);
admin data browser History lists/restores record revisions (contract 6).
`?list.mode=history` opens the history tab of a record (deep link). Only the
news and team-members templates carry a published-status filter; the other
four stay as before.


Requires core **>=0.1.44** for the entry-list styles, their routes and the
record history. Pairs with `@selfhelp/shared` 1.24.0: `package.json` and the
lockfile pin it. A registry-backed `npm ci` therefore needs 1.24.0 to be
published first (order of the release: shared, then the consumers, then the
tags); until then the build is verified against the local packed artifact
described in the shared repository (`docs/developer/release-and-versioning.md`).

### Added
- **Entry lists.** The new `entry-form-list` style shows a person's own
  entries as a table or as cards and lets them add, view, edit and delete one
  without leaving the page, in a dialog or on the page itself. The first paint
  is drawn by the server and the page reads nothing again after it loads.
  Search (2 to 100 characters), sort and paging live in the address bar, so a
  reload, Back, Forward or a shared link show the same list; two lists on one
  page do not disturb each other or the rest of the page. Rows can carry the
  quick actions the editor configured, each asking for confirmation when the
  editor asked for it. Everything the person may do is decided by the server;
  the list only shows what it was told.
- **Data views.** The new `data-view` style shows records of a data table
  read-only, as a table or as cards, with search, sort, paging and a link from
  each row to its own page (`detail_url`). It can be public. It has no add,
  edit or delete control, and a forged write is refused by the server.
- **Your own design for each record.** A data view can use the layout *Custom*:
  the sections placed inside it (a card, a title, a badge, a button ...) are the
  design of one record, and the column names in double braces (`{{title}}`,
  `{{record_id}}`) show each record's values. Search, filters and paging work as
  before. *Record container classes* place the records on the page (a responsive
  grid) on the web; the phone stacks them.
- **History of an entry.** A person who may see the history opens the list of
  saved versions of an entry, reads one, compares two versions field by field,
  and restores an older one (files that are no longer available are named, not
  silently dropped).
- **Visual list editors in the section editor.** Columns, default order,
  controls (search and filters), fixed filter and quick actions are edited as
  rows with labels, reordering and the data table's own column names: no JSON
  and no SQL. A problem in the configuration is shown next to the field before
  it is saved.
- **Unsaved input is protected.** In an entry form, Cancel, the close button,
  Escape and the browser's Back button ask "Discard your changes?" when
  something was typed or a file was chosen; "Keep editing" keeps the form and
  the typed text. Double-clicking Save writes the entry once.
- **A save over somebody else's change keeps your text.** When the entry was
  changed by someone else after it was opened, the save is refused and the
  dialog keeps what was typed. The person reloads the entry, compares, or
  chooses to save over it.
- **Six redesigned CMS-in-CMS templates.** Team members, News, FAQ, Events,
  Contact directory and Testimonials each come with their own public design and
  one list in the CMS that holds the form: add, edit, delete and restore
  records, search and filter, a portrait upload for team members, Cancel /
  Reopen for events, Approve / Hide for testimonials. Events, contacts and
  testimonials are drawn from a card of your own (event cards, contact cards,
  a quote wall). Select values carry a short code with a label per language,
  and sample records come in German and English. Imported pages stay private
  until an editor opens them. The template guide lists a compact and a spacious
  set of classes for each.

### Changed
- **The CMS app wizard builds one list.** Scaffold now creates the CMS list
  (`/cms/<name>`, with the form inside it), a read-only public list and a
  public detail page over the same data; the preview says what each page does,
  a new form needs the CMS list, and an existing data table gets a list that
  shows and deletes its records.
- A form shown inside an entry list is saved through the normal form
  endpoints and sends the version it started from; it does not reload the whole
  page payload after a save, only its own list.
- Signing in or out, switching account, impersonation, and a change of the
  person's roles drop the cached lists and histories, so the same address never
  shows another person's records or buttons.
- Table lists scroll sideways inside their own box on a phone, and the text
  that explains a list (counts, labels, hints) is one step darker for contrast.
- Very long labels and values (a questionnaire's sentence-long question, an
  unbroken string) break inside a list, its dialog and its form: the dialog no
  longer grows past the screen, at 390 px and at 1366 px.

---

## v0.1.70 — 2026-11-11

Requires core **>=0.1.43** for the navigation warning tags and the asset
rework. The rest of the release works against any core in range.
(0.1.69 was never tagged; this is the first published build of the wave.)

### Added
- **Assets: edit and replace.** Each asset has an Edit action: change its
  name, default alt text, folder, who can see it and who can manage it, or drop
  in a new file. A replaced file keeps the asset's address, so every page using
  it shows the new file. Upload and edit share one form.
- **Assets: default alt text.** Set an alt text once on the asset; image
  sections that leave their own alt empty use it. A section's own alt still
  wins.
- **Assets: bulk actions.** Select assets to add groups, remove groups they all
  share, move them to another folder, delete them after a confirmation, or
  export only those.
- **Assets: nested folders.** The asset page is a folder tree: open several
  folders at once to see their subfolders and assets (paged inside each
  folder). Folders show how many folders and assets they hold. Create, rename
  (in place), move and delete folders from the page itself, or drag assets and
  folders onto a folder; every drag also has a menu or bulk-bar equivalent. A
  folder can only be deleted when it is empty. Search and the group filter look
  in every folder and link each result to its folder. The header counts every
  asset. Requires core **>=0.1.43**.
- **Assets: change access for a whole folder.** A folder's menu has **Set
  access...**: apply who can see and/or who can manage to every asset in the
  folder and its subfolders. It is a one-time change to the assets (new uploads
  are not affected), all or nothing, and refused with a message if any asset is
  not yours to change.
- **Assets: upload many files at once.** The upload form lists the chosen
  files with an editable name and alt text each and their upload status. The
  folder is typed as a path (`Team/Photos`); missing folders are created only
  when the upload starts. A file identical to one already stored is still
  uploaded, with a warning that names the existing asset. Files that fail stay
  in the list for a retry. The form fits a laptop screen without a scrolling
  dialog; only the file list scrolls.
- **Assets: real file names and types.** The stored extension decides the type
  column (a CSV shows as CSV) and downloads are named
  `<name>-<id>.<extension>`.
- **Assets: who can manage them.** "Who can manage it" picks the roles that
  may see, edit and delete an asset in the CMS; left empty on upload, your own
  roles get it. Researchers on one instance do not see each other's assets.
- **Users: role filter.** The users list and its CSV export can be filtered
  by role, next to group and status. Requires core **>=0.1.43**.
- **Groups and Roles: searchable members.** "View members" can search, filter
  by status and page through the members, like the users list. It needs
  `admin.user.read`. Requires core **>=0.1.43**.
- **Form uploads in Admin → Data.** File cells show the file name with View
  and Download buttons instead of the raw storage path. A cell with several
  files opens a list with "Download all (zip)", and the export menu downloads
  the files of the shown rows as one zip. Only the columns of a file-upload
  field are file columns: the server says which, so a text answer that happens
  to look like a stored path stays plain text. Requires core **>=0.1.43**.
- **Assets: only the actions you may use.** Edit and Delete show on an asset
  only when your roles may update or delete it, and the lock marks an asset you
  may not view. A thumbnail that fails to load for any other reason says
  "Preview unavailable" instead of "No access". Requires core **>=0.1.43**.
- **Warning tags in the navigation builder.** Menu items now show, per row,
  why they will not appear the way you expect. A "Not in public menu" tag
  marks items the public menu drops — a headless page, a system page type, or
  a page the visitor cannot access — each with the reason in a tooltip. Separate tags flag what the selected header preset
  renders but the item leaves empty: a root item with no children (which
  makes Dropdown and Mega menu look identical to Simple), and a missing icon
  or description on entries shown in mega-menu panels and dropdown rows.
  Previously a preset change could appear to do nothing with no explanation.
- Description tags respect the language you are editing, so a description
  that exists only in another language no longer hides an empty panel entry.
- **About this platform.** The `version` section draws one designed card: title
  and SelfHelp version badge, tabs per non-empty group with counts, a filter
  box, and a table of name / licence badge / version. The website list is
  generated from the installed packages at build time, never typed. Visitors see
  names and licences; exact versions show only for people who may read the
  system page. Filter and empty-state labels are style fields (`label_filter`,
  `label_no_match`).
  Every heading is an editable field of the section. Requires core
  **>=0.1.43**.
- **System page: every component with its exact version.** New cards list the
  backend's frameworks and libraries and the website's own libraries, each with
  version and licence. Requires core **>=0.1.43**.
- **Referrers analytics.** A visitor who arrives from another site is counted
  under that site's host in the admin Referrers card. Only the host is sent,
  once per visit (the server render sends it; the browser keeps a fallback only
  when that render did not deliver the landing page, and dismisses it once the
  SSR-seeded query hydrates so a language switch or refetch cannot double-count);
  clicking through the site, a hover prefetch and visits from the site itself
  send nothing.

### Changed
- **Assets: clearer drag and drop.** Dragging on the asset page scrolls the
  page by itself near the top and bottom edge, and the mouse wheel scrolls
  while you drag. Grab an asset or folder anywhere on its name, not only the
  grip. Folders that can take the drag are outlined; the one under the pointer
  turns solid blue with "Drop to move here" and what it holds is tinted. The
  "All assets" strip grows into a big drop area while you drag, and a "Top
  level" target floats at the side of the screen when the strip has scrolled
  out of view. A line at the bottom says what a drop would do, and the drag
  shows the name of what you move.
- **Assets: public unless restricted.** An asset with no groups is public;
  "Who can see it" restricts it to members of the chosen groups. New uploads
  have no groups and the form says **THIS ASSET IS PUBLIC** until you pick
  some. The folder access panel and the "Asset Folders" tab in the Groups ACL
  modal are removed. The Assets page uses the same header, filters (Apply /
  Reset / Refresh) and footer as the other admin lists.
- **Assets: no more overwrite.** Uploading a file with an existing name adds a
  second asset instead of replacing one, and import skips assets that already
  exist.
- **Assets are stored under their id, with a separate name.** Each asset's
  generated id replaces its file name (no extension). A **Name** without
  extension, editable on upload and edit and set to the uploaded file name by
  default, is what the list shows, with the id beneath it; pickers show
  `name.extension`. Downloads are saved as `<name>-<id>.<extension>`.
- **Assets: the Folders button and its dialog are gone.** Folders are managed
  in the tree itself. The admin role no longer appears in "Who can manage it":
  admins can always manage every asset.
- **Groups: researcher instead of therapist, no admin group.** Page import and
  navigation import mention subject and researcher; the page import group
  picker, the create-page dialog and the CMS app wizard no longer hide an
  "admin" group (admin rights come from the role).
- **Groups: no group type.** A group only decides who sees a page or an asset,
  so `id_group_types`, the `groupTypes` lookup constants and the "Type N" badge
  in the role's group permissions are gone. Group requests and responses carry
  `add_to_new_pages` instead (a new public page gives that group `select`); the
  admin checkbox for it is still to come. Requires core **>=0.1.43**.
- **Assets are addressed only by their delivery URL.** The asset type no
  longer has `file_path`, and `getAssetUrl` keeps no mapping for old
  `uploads/...` paths: backend asset URLs go through `/api/assets/...`, other
  relative paths are served as they are.
- **Assets: who can manage it, on edit.** The edit form shows the roles that
  manage the asset by name, even when you may not list all roles, and sends the
  roles only when you change them. An emptied list is not saved: the field asks
  for at least one role ("Choose admin to keep this asset admin-only").
- **Assets: import says why an asset was skipped.** The import dialog explains
  that groups are matched by name and that an asset naming a group missing on
  this instance is not imported (it would become public); it is listed as
  failed with the group names. Requires core **>=0.1.43**.
- **Group and role pickers show every group and role.** The pickers of the
  users list and form, bulk membership, registration codes, assets, page and
  navigation import, new page and the CMS app wizard read all pages of the list
  instead of one, so a long list is no longer cut off.
- **Cleaning a user's data** also lists "all files uploaded by this user".
  Requires core **>=0.1.43**.
- Uses `@selfhelp/shared` 1.22.1 (rate-limit helpers for the login, 2FA and
  password-reset messages; `files_public` on file-input).

- **Child-page navigation styling.** The left sidebar gains a divider on its
  right edge matching the admin navbar, and each entry shows its route path
  under the label. The previous/next pager uses equal-width cards with
  "Previous"/"Next" labels and a divider separating it from page content.
  Keyboard focus outlines were added to sidebar entries, pills, and pager
  cards, which previously had no visible focus state.
- The floating "Edit page" admin shortcut moves from below the site header to
  the bottom-right of the viewport.
- The public-menu exclusion rule is now read from the backend rather than
  reproduced in the frontend, so the builder's verdict cannot drift from what
  the public menu actually renders.
- Uses `@selfhelp/shared` 1.23.0 (the types of the about-the-platform block
  and of the extended system version).

### Fixed
- **Web logins count per visitor address.** The dedicated login route forwards
  `X-Forwarded-For` to the backend the same way the catch-all proxy does, so
  the per-address rate limit (core 0.1.43) also covers sign-in from the site.
- **Accessibility (screen readers and keyboard).**
  - Every icon-only button has a name, including the close button of every
    dialog, alert and notification and the pagination arrows. The section
    drag handle (mouse only) is no longer a dead keyboard stop.
  - Form fields are named by their label: every field in the CMS inspectors,
    the admin search and filter boxes, and the public form inputs (text area,
    radio options, sliders, combobox, rich text).
  - The CMS select pickers and the public combobox can be reached and opened
    from the keyboard.
  - The per-field language switch (DE/EN) is made of buttons you can tab to
    and press; it also says which languages are translated.
  - Each admin screen has one main heading; sortable columns announce their
    sort order.
  - The site and admin searches announce how many results were found, and
    their results are links (open in a new tab works).
  - A test fails the build if a new icon button or input has no name.
- **Admin messages say what happened.** Saving or deleting a page names the
  page by its keyword instead of its id (`Page "477"`). Errors in groups,
  roles, permissions, versions, cache, actions, sections and registration codes
  show the server's reason (e.g. "Group name already exists") instead of
  "Conflict" or "Bad Request". Creating, editing or deleting a group or role,
  and saving a configuration page, show one toast instead of two.
- **Publishing panel before the first publish.** A page that was never
  published says "Not published yet" instead of "Changes detected since last
  publish", and no longer offers "Compare Draft vs Published", which opened an
  empty comparison.
- **Assets: Export downloads the zip again.** The request option asking for a
  binary response was ignored, so the download failed with
  "Failed to execute 'createObjectURL' on 'URL'".
- **Signing in from "Page not found" returns you to the page.** A guest who
  opens a protected page and uses the Sign in button now lands back on that
  page after login (including after the 2FA step) instead of on home.
- **Sign-in only returns you to pages of this site.** Every sign-in link (the
  guard on protected pages, an expired session, another tab signing out, the
  "Page not found" button) now carries the return address in one parameter,
  `redirectTo`, and the login form and the 2FA step follow it only when it is a
  path on this site. An address on another site is ignored, so a crafted login
  link can no longer send you somewhere else after signing in.
- **Admin screens no longer show old data after a change.** After adding or
  removing users from groups, sending activation mails, deleting users,
  cleaning a user's data, or changing groups, roles, scheduled jobs, data rows
  or assets, the affected lists and counts refresh. The group and role lists,
  scheduled jobs, data rows and the pickers of the section inspector also
  refresh when their screen was closed at the time. The user edit dialog opens
  with the current groups and roles, so saving it can no longer undo a bulk
  membership change.
- **CMS style icons.** The "entry table" and "entry record form" styles have
  their own icons in the style picker, and a test fails when a style of the
  shared registry has none.
- **CMS app templates: "Add new" no longer opens a dialog titled "Edit …".**
  Each template's single add/edit form page now has a neutral title (e.g.
  "Question" instead of "Edit question"). Applies to new imports; existing
  apps keep their title until it is changed in the page editor.
- **Compare Versions dialog.** Escape now closes it, the side-by-side diff
  renders as a table instead of stripped raw text (added/removed lines in
  green/red), and JSON Patch / Summary show pretty-printed JSON instead of
  `""`. Comparing a version with itself (including draft vs draft) shows
  "No differences" instead of a blank pane or an error, and the draft always
  sits in Version 2 so the labels match the diff direction.
- **Add to menu adds the page.** In the page editor, "Add to menu → <menu>"
  now adds the page to that menu (menus it is already in are disabled) instead
  of only opening the menu builder. Adding an item in the menu builder now
  shows a confirmation.
- **Header search** waits for a typing pause instead of sending a request per
  keystroke, and the arrow keys and Enter move through and open results.
- **Clearer empty states.** Data Browser says "No data tables selected" (with
  a hint) when tables exist but none are picked, and Actions only suggests
  adjusting filters when filters are actually applied.
- The color scheme button is labelled with the current scheme
  ("Color scheme: Dark") instead of "Toggle color scheme".
- The CMS Apps page points editors at "Manage content" instead of the
  `/cms/<app>` URL, which does not exist.
- Admin edits no longer refetch pages, sections, versions and languages twice
  after each change, and section-only changes no longer reload the page list.

### Removed
- The unused `hookTypes` lookup constants. The backend dropped that lookup
  type.

---

## v0.1.68 — 2026-07-29

Requires core **>=0.1.42**. Both sides must land: the backend pins
`supports.frontend >=0.1.68`, and the registry resolver refuses an
incompatible pair.

### Added
- **Clean user data (restored from SelfHelp v1).** Users Management gains a
  "Clean user data" row action that removes everything a user produced —
  activity logs, submitted input data, and scheduled actions — while keeping
  the user account itself. It is the erasure path for a GDPR request, as
  distinct from deleting the account. Because the row stays in the list
  afterwards, the confirmation modal names what will be destroyed and requires
  typing the user's email address.
- Cleaning reports what was removed; the admin Users list "Activity" column
  drops to 0 for the cleaned user.

### Changed
- The `clean-data` endpoint's client-side permission gate moves from unset to
  `admin.user.update`, matching the backend route permission. The backend
  additionally requires delete-level access to the specific user, which is a
  resource-side check the client gate deliberately does not mirror.

### Fixed
- **Cleaning user data now actually erases it.** Core versions before 0.1.42
  answered `200 {"cleaned": true}` from a stub that deleted nothing. The action
  was unreachable from the UI until this release, so no erasure was ever
  silently lost — but the `supports.core` floor is raised to 0.1.42 so this
  release cannot pair with a core where confirming an irreversible erasure
  reports a success that did not happen.

---

## v0.1.67 — 2026-07-28

Requires core **>=0.1.41**. Both sides must land: the backend pins
`supports.frontend >=0.1.67`, and the registry resolver refuses an
incompatible pair.

### Changed
- **Asset bytes are fetched from `url`, never `file_path` (breaking).** Core
  0.1.41 moved asset files out of the backend document root, so the old static
  `/uploads/assets/...` URLs now 404. Every image, video, preview, download and
  link is built from the asset's `url` (`/cms-api/v1/assets/<folder>/<name>`),
  which authorizes each request against the folder ACLs. `file_path` remains a
  logical key for display and identity only. The bytes ride the existing BFF
  (`/api/assets/...`) so the proxy attaches the caller's token; addressing the
  backend route directly would send the request anonymously, hiding every
  image from admins and from users who have been granted the folder.
- Asset pickers (navigation logo, action config) now persist the delivery URL.
- `getAssetUrl` maps legacy `uploads/assets/...` paths onto the delivery route
  so previously stored references still render. The frontend's own static
  artwork under `public/assets/` (the app logos) is a different directory
  from the backend's `uploads/assets/` and is unaffected — it stays served
  by Next.

### Added
- **Per-folder "Public — anyone can view" toggle** on the Assets page. Public
  folders are readable by everyone, including logged-out visitors, which keeps
  logos and public-page imagery working. Enabling asks for confirmation and
  names the folder; disabling does not. Open access grants view access only —
  uploading and deleting still follow group permissions.
  This is folder-scoped and separate from the group-scoped folder-ACL editor in
  the Groups page; both are needed.
- The toggle is gated on `admin.group.acl` because it is an access-control
  decision. Users without it see the current state read-only rather than hidden.
- **"No access" placeholder** in the asset manager. A `403` on an image is an
  expected state now, so a lock placeholder is shown instead of a broken image,
  with no error toast.

## v0.1.63 — 2026-07-09

### Changed
- **`@selfhelp/shared` `1.21.6`** — canonical `buildPagesResolvePath` for SSR +
  browser resolve; shared form-record prefill; Live Preview uses backend
  `/pages/resolve` (no local route matcher). Do not pin shared `2.x`/`3.x`
  tags from the feature-branch staging history.
- **`entry-record`** — uses **Load record from route parameter**
  (`load_record_from`) like `entry-record-form`; author SQL **Filter** removed
  from the style. CMS-in-CMS detail bundles updated. Requires core `>=0.1.36`
  and `@selfhelp/shared` `1.21.6`.
- **Public hover prefetch** — warms `PAGE_BY_PATH` via `/pages/resolve` (same
  cache key as SSR / `DynamicPageClient`), not keyword-only slots.
- **Column inspectors** — `SelectedColumnsField` is an alias of
  `DataTableColumnSelectField` (`mode="multiple"`); ordered `fields_map` labels
  stay on `FieldsMapField`.
- **Live Preview path matching** — parameterized public URLs
  (`/team-members/{record_id}`) resolve via page `url` patterns before any
  last-segment keyword fallback, so record detail paths keep the correct CMS
  keyword.

---

## v0.1.62 — 2026-07-09

Entry-table / entry-holder / form field editors: proper URL pickers, column
mapper, sort-column dropdown, and inline SQL filter builder.

### Added
- **`FieldsMapField`** — visual column + label mapper for `entry-table` (`fields-map` type).
- **`DataTableColumnSelectField`** — clearable default sort column picker (`select-data_table_column`).
- **`useResolvedDataTableName`** — shared hook resolving `data_table` id → table name for column-driven editors.
- **Filter preview panel** — entry-filter builder shows normalized filter, stored procedure call, and SQL shape via `POST /admin/data/query-preview`.

### Changed
- **`EntryFilterField`** — loads columns from the bound data table, removes duplicate label + raw Monaco editor (entry-list filters).
- **Field catalog** (core `0.1.36`) — `add_url` / `edit_url` / `redirect_on_save` → `select-page-keyword`; `fields_map` → `fields-map`; `filter` → `entry-filter`; `form-record` / `form-log` use `data_table` instead of legacy `name`.
- **CMS-in-CMS bundles** — form sections bind `data_table` via `@section:<form>` tokens; public list/detail and CMS list pages wrap content in a padded `container` shell (`size: lg` + `css_mobile` spacing) for readable import previews on web and native.

---

Restore legacy **field-based** data binding for `entry-list` / `entry-record`
(property fields instead of `data_config`). Pairs with core `0.1.35` (breaking;
reimport CMS-in-CMS bundles).

### Added
- **Entry filter SQL builder** — section inspector renders `filter` with the
  data-config SQL builder + Monaco editor on `entry-list` / `entry-record`.
- **Selected columns picker** — `selected_columns` reloads options when
  `data_table` changes (`select-data_table_columns` field type).
- **`load_as_table` web renderer** — `EntryListStyle` wraps hydrated children
  in `<table><tbody><tr><td>` when enabled.

### Changed
- **CMS-in-CMS example bundles** — six templates rewritten to use
  `fields.data_table` / `own_entries_only` / `filter` / `scope`; detail holders
  scope rows with `filter` + `{{route.record_id}}` only; `data_config` no longer
  binds entry rows.
- **`@selfhelp/shared` types** — `IEntryListStyle` / `IEntryRecordStyle` carry
  binding fields; `style-schema.snapshot.json` updated.

---

## v0.1.60 — 2026-07-08

First-class **CMS Apps** product unit. Pairs with core `0.1.34` (breaking
admin API: `/admin/cms-apps*` replaces `POST /admin/pages/cms-app`).

### Added
- **Multilingual option grid** — select, radio, combobox, and segmented-control
  sections edit stable codes plus every public language's label in one table,
  with precise validation, examples, and copy buttons.
- **CMS Apps Host Admin** — `/admin/cms-apps` index and `/admin/cms-apps/[slug]`
  detail for app metadata, page assignment / roles, scaffold, live preview, and
  **Manage content** (opens the CMS list surface). Permissions:
  `admin.cms_app.read|create|update|delete`.
- **CMS Apps navbar accordion** — apps listed under **CMS Apps**; assigned pages
  are excluded from Content Pages.
- **Empty shell + scaffold** — create an empty app, then scaffold pages via
  `POST /admin/cms-apps/{id}/scaffold` (separate from create).

### Changed
- Web and mobile option renderers now share `@selfhelp/shared` parsing and
  legacy `text`/`label` fallback behavior; form submissions remain code-only.
- All six CMS-in-CMS templates now exercise stable enum codes and
  `{{_field_label}}` output on their public surfaces.
- Page list / navbar treat `cms_app_id` as the grouping axis for CMS-in-CMS apps.
- Example CMS-in-CMS bundles carry `cms_app` + per-page `cms_app_role`
  (documented in `examples/cms-in-cms/README.md`); import of legacy
  CMS-in-CMS page-only bundles is rejected by core.
- CMS app response types (`ICmsApp`, `ICmsAppPage`, `TCmsAppRole`) come from
  `@selfhelp/shared` (no parallel local contract).
- CMS Apps navbar adds **Import template** (examples gallery); **Scaffold**
  remains on the app detail page (needs app id).

### Fixed
- Example template imports no longer fail when keyword prefixes contain underscores
  (e.g. `demo_team_members_`): CMS app slugs are sanitised to kebab-case, empty
  shells are reused, and sample-record import is available in the Import dialog.
- **Delete shell** is available from the CMS Apps list (with confirmation) as well
  as the detail page; operator guide at `docs/user/cms-apps.md`.
- Team Members example styling refreshed for a modern public directory look.

### Removed
- Legacy create-wizard call to `POST /admin/pages/cms-app` (and the old
  `CmsAppWizardModal` on the pages list).

---

## v0.1.59 — 2026-07-06

Navigation overhaul — strict contract v2, no backward compatibility — plus the
CMS-in-CMS polish wave (entry-table rename, record edit mode, template
gallery). Pairs with core `0.1.33` and `@selfhelp/shared` `1.21.5` (breaking
wave previously staged as shared `2.0.0`–`3.0.1`, then republished as `1.21.5`:
navigation contract v2 plus the `show-user-input` → `entry-table` rename).

### Added
- **Start from template gallery** — the Export/Import dialog's example tab
  becomes a template gallery: six curated CMS-in-CMS apps (team members, news,
  FAQ accordion, events, contact directory, testimonials) with descriptions and
  tag badges. **Use this template** pre-fills a demo keyword prefix AND route
  prefix (the backend rewrites in-bundle links to match), so one click gives a
  collision-free, fully clickable app with sample data. The CMS app wizard
  cross-links to the gallery via a **Browse templates** panel.
- **Record edit mode (`form-record`)** — forms configured with
  `load_record_from` prefill the record addressed by the route param (all
  languages, translatable inputs grouped in language tabs) and submit an
  **update** with the explicit `record_id`; the wizard's admin detail page is
  now that edit form in a modal instead of a read-only `entry-record`.
- **`entry-table` per-row edit affordance** — rows expose a pencil action when
  the server-computed `_can_edit` flag allows it (mirrors `_can_delete`).
- **Header top row (double presets)** — `web_header` root items with
  `layer: 'top'` render as the upper utility-row links on `double-dropdown` /
  `double-mega-menu`; single presets merge both rows deterministically (main
  first, then top) via shared `splitHeaderLayers` / `mergeHeaderLayers`.
- **Builder layer sections** — the menu builder shows separate "Top row" /
  "Main row" sections for double header presets with drag between rows and
  "Move to top/main row" item actions; top-row items cannot have children.
- **Footer preset picker** — `web_footer` layout (`columns` / `inline`) is a
  typed preset with shared options/labels; `inline` flattens groups to one link
  row via shared `flattenFooterItems`.
- **Presentation fields** — item modals edit per-language `label`,
  `description`, and `aria_label`; the public payload always carries them.
- **Item-limit counter** — the bottom-tabs builder tab shows the root-item
  count against the menu `item_limit`.
- **Burger top-row section** — the mobile burger drawer renders main items,
  then a divider and the top-row links.
- **Branch navigation layout (sidebar / pills / breadcrumbs / pager)** — pages
  inside a menu branch render with a sticky left sidebar (collapses to a pill
  strip on small screens), an optional breadcrumb trail, and prev/next pager
  cards with the neighbour pages' translated titles. Driven by the new
  `children_nav` (menu default + per-item override) and `show_breadcrumbs`
  contract via shared `resolveWebBranchNavContext`; configured in the menu
  builder (web header tab + item edit modal).
- **Corner admin edit button** — admins get a floating edit button stacked
  under the debug button (top-left) on every public page that jumps straight
  to `/admin/pages/{keyword}` for the page being viewed; hidden in preview and
  on admin routes.
- **Header search across languages** — search hits now come from all
  languages (deduped per page, request-language title preferred) and render as
  rich options (title + snippet + type badge) keyed by unique page keywords —
  fixing the Mantine "Duplicate options" crash on same-title pages.
- **Titled page pickers** — the add-existing-page picker, child checkboxes,
  and start-page selectors label pages with their localized title (two-line
  option: title + URL/keyword) instead of raw keywords.
- **Landing templates in the example gallery** — the `hero-home` bundle is
  rebuilt as a full headless landing page (hero split, stats, six feature
  cards, how-it-works, quote, CTA; de-CH + en-GB, dark/light safe) and a new
  `mobile-onboarding` guest onboarding bundle ships alongside it.
- **Admin analytics dashboard** — `/admin` is a real dashboard: page-view
  totals, unique visitors, and web/mobile split cards, a per-day traffic area
  chart (views/visitors toggle), top pages, external referrers, and a
  "Today's operations" panel (due/executed jobs, form submissions, visits).
  Filters: platform (all/web/mobile) and range (7/30/90 days, 12 months, all
  time). Powered by the new core `admin.analytics.read` endpoints
  (`/admin/analytics/summary`, `/admin/analytics/today`); widgets hide for
  users without the permission.
- **Branding size + placement** — navigation settings let editors pick the
  logo size (`sm`–`xl`) and variant (logo + name / logo only / name only);
  the asset dropdown now refetches on open/focus so new uploads appear
  without a full browser refresh (`useAssets` `fresh` option).

### Changed
- **Admin navbar accordion redesign** — the left admin menu is grouped into
  persistent multi-open accordion sections (Pages / Menus / Users & Access /
  Content / Automation / System / Admin) with inline quick actions (create
  page, CMS app wizard, import/export, menu builder), a compact brand row
  (small logo + wordmark), wider rail, no icons on nested page links, and a
  soft left-border indent instead of the blue indicator line for submenus.
- **Navbar search matches titles** — the admin quick search indexes every
  language's page title alongside keywords/URLs.
- **Consistent admin page padding** — all admin routes render inside
  `AdminPageContainer` (uniform gutters for roles/groups/users/assets/data/
  cache/languages/actions/scheduled-jobs/plugins/system/navigation/…).
- **Wider two-column modals** — menu placement & icon, add-menu-item, user,
  group, and role modals lay out in two columns (~860px) so they fit without
  internal scrolling.
- **Headless auth pages matched to login** — reset-password (request + set
  forms, success screens) renders in the same centered `Paper` card as login
  with `PasswordInput` fields and a back-to-sign-in link; core 0.1.33 flags
  `reset-password` / `validate` / `maintenance` headless.
- Header/footer/burger rendering and active states now come from
  `@selfhelp/shared` (`isMenuItemActiveOnWeb`, footer helpers,
  `isDoubleWebHeaderPreset`); local duplicates were deleted.
- **`show-user-input` renamed `entry-table`** (`@selfhelp/shared` `1.21.5`):
  the renderer is `EntryTableStyle.tsx`, dispatched on `style_name:
  'entry-table'` with `IEntryTableStyle` / `IEntryTableEntry` types. No alias
  is kept — sections keep working because the backend renames the style row in
  the same release.
- Navigation bundle export/import panel accepts only the strict
  `selfhelp/navigation-bundle` **v2.0** (menus with `preset` / `max_depth` /
  `item_limit`, items with `layer`, translations with `aria_label`).
- Admin navigation API types are strict: menu definitions carry `key`,
  `is_system`, `preset`, `max_depth`, `item_limit`; items carry `layer`,
  `children_nav`.
- **Mega menu + dropdown restyle** — hover-card panels with icon tiles,
  two-line entries, proper spacing/radius, and active-state pills on the
  top-level triggers (new `WebsiteHeaderRenderer.module.css`).
- **Utility cluster grouping** — language, theme toggle, and profile now sit
  together in the header (both single- and double-row presets); the standalone
  admin header button is replaced by the corner edit button.
- Live Preview web→mobile sync resolves nested page URLs to their real CMS
  keyword via the navigation route list (off-menu pages open as modal pages on
  mobile instead of failing to load by path).

### Removed
- `config` handling on menus (`config.footer_layout` replaced by the preset).
- Child-source / auto-include UI assumptions and the legacy
  `navigation.types.ts` vocabulary file.
- v1.0 bundle import support and fixtures.
- The pill-tab-only child-page navigation (now one of the `children_nav`
  modes) and the old header `AdminButton`.

## v0.1.58 — 2026-07-01

### Added
- **Menu builder admin UI** at `/admin/navigation`: edit web header, web footer,
  mobile drawer, and mobile bottom tabs; drag reorder; child-source modes;
  exclusions; convert auto-children; startup/search settings; and web header
  preset selector.
- **Navigation assignments on page create** — optional step to add a new page to
  one or more menus in the same transaction (`navigationAssignments`).
- **Page inspector navigation membership** — read-only badges (explicit vs
  auto-included), add/remove/open-in-builder shortcuts.
- **Search visibility** page property — inherit / show / hide in website search
  (access rules still apply).
- **Grouped footer columns** — `web_footer` menu groups, nested page links, and
  external URLs render as footer columns.
- **Header search** wired to backend search modes (`content_index`, searchable
  pages, menu pages) with min-char threshold from navigation settings.
- **Web startup redirect** — guest/logged-in landing pages and last-visited
  fallback from `GET /navigation` startup payload.
- **Example bundles catalogue** — hero home, mobile onboarding, and CMS-in-CMS
  templates importable from the admin export/import dialog.
- **Playwright visual spec** for the public navigation header (`e2e/visual/navigation-header.spec.ts`).

### Changed
- **Website header** now renders from `GET /navigation` via
  `WebsiteHeaderRenderer` (six Mantine-inspired presets) instead of
  page-level `web_nav_render` grouping.
- **Admin sidebar** menu sections (web header, footer, mobile drawer, tabs) are
  driven by resolved menu-builder preview trees.
- **Public branch navigation** uses shared menu resolution instead of per-page
  render modes.
- Raised `supports.core` `>=0.1.31` → `>=0.1.32` for the menu-builder backend
  wave. Pairs with `@selfhelp/shared` `1.21.0`.

### Removed
- Page-level **header/footer position** editors (`MenuPositionEditor`,
  `DragDropMenuPositioner`).
- **`GlobalDynamicNav` / `VirtualNavigation`** and page-level
  `web_nav_render` / `mobile_nav_render` inspector fields.

---

## v0.1.57 — 2026-06-30

### Added
- **DB-driven public routing (host issue #30).** The catch-all route turns the
  slug into a path and resolves the page server-side via the new open-access
  endpoint `GET /cms-api/v1/pages/resolve`, replacing client-side keyword parsing.
  Dynamic URL segments arrive as `route_params` and the response carries
  `matched_url_pattern` / `canonical_url`.
- **Page export / import.** The admin Pages list gains a dialog to export selected
  pages as a portable bundle (with related-page suggestions) and to validate +
  import a bundle (keyword/route prefixes, skip-conflicting, activate-routes).
- **"Create list + detail pages" wizard.** A guided modal scaffolds a public
  and/or admin list+detail page pair bound to a data table (DB routes + entry
  styles), with a live URL preview and quick links to the generated pages.
- **Navigation pages, nav rendering & page icons (host issue #30).** The page
  inspector gains a mobile-icon picker (`select-icon-mobile`, lucide preview via
  `lucide-react`) and two navigation-render selects (`web_nav_render` /
  `mobile_nav_render`) with friendly labels + descriptions, plus hint banners
  explaining the automatic navigation menu. Public pages with no body sections
  but menu-visible children auto-render a **virtual navigation** block via the
  web renderer registry (`header-dropdown` default, `tabs`, `sidebar-drawer`,
  `hero-cards`).
- **"Example bundles" import tab.** The page export/import dialog lists the
  shipped example bundles (`GET /admin/pages/examples`) and loads one straight
  into the import flow with a safe keyword/route prefix pre-filled.
- **Sized, standardized page modals (`open_in_modal`).** Pages that open in a
  modal now render through one shared `PageModal` — identical header (page title +
  close), backdrop, and a scrollable body for every modal. Authors set the box
  size with the new page properties **Modal width / Modal height** via a preset
  dropdown (`auto`, `50%`…`100%`) that also accepts a typed custom CSS length;
  empty falls back to the default **80%** of the viewport and every modal (incl.
  `auto`) is capped at **90%**.
- **Import viewer groups.** The page import dialog gains a **Viewer groups**
  multiselect; the chosen groups are granted access to every imported page
  (read-only on public pages, full access on CMS-app pages). Admins always have
  access.

### Changed
- **Reset-password / Validate styles read route params.** They consume
  `route_params.user_id` / `route_params.token` from the resolver instead of
  parsing the URL; `ROUTES.RESET_PASSWORD` is `/reset`.
- **Global header menu respects the navigation contract.** The website header
  menu now renders through the same shared web nav-render registry as in-page
  navigation, so it shows page **icons** + child **dropdowns** and links use each
  page's real (DB-resolvable) `url`.
- **Global menu is fully dynamic per page menu style.** Top-level menu pages are
  grouped by their `web_nav_render` and the header loads **one menu per used
  style** — only the styles the site actually uses appear (one style → one menu,
  several styles → several menus). Inline-friendly styles (`header-dropdown`,
  `tabs`) render directly in the bar; overflow styles (`sidebar-drawer`,
  `hero-cards`) render inside a slide-over **Drawer** opened by a burger button.
  The pure grouping helper `groupByWebNavRender` is unit-tested.
- Raised `supports.core` `>=0.1.28` → `>=0.1.31`: every public page is now resolved
  through `/pages/resolve`, which first ships in core `0.1.31` (backend
  `supports.frontend` raised to `>=0.1.57` in lockstep). Pairs with
  `@selfhelp/shared >=1.20.0` (the navigation module + page-icon/nav-render types
  + the optional `IPageContent.modal_width`/`modal_height`; caret bumped
  `^1.18.0` → `^1.20.0`).

### Fixed
- **Off-menu web pages no longer open in a modal.** Visiting a public page that is
  not on the web header/footer (for example the legacy seeded `/home` page after a
  navigation menu replace import) now renders as a normal full page. Web modals are
  limited to pages with the explicit `open_in_modal` property. Closing a modal
  with no browser history now returns to the configured web startup page instead
  of always pushing `/`.
- **Imported (and nested) pages are reachable again.** Removed the legacy
  `/{keyword}` child-page URL rewrite that broke DB-driven routing — navigation
  links now use each page's real route path, so an imported page no longer 404s.
- **Modal pages close again.** The shared `PageModal` now closes on the header
  close button, the backdrop, and `Escape` — it dismisses the modal immediately
  and navigates back (falling back to the home page when there is no history), so
  an `open_in_modal` page opened directly no longer gets stuck open.
- **Menu pages with a non-default style no longer vanish.** Pages set to a menu
  style the header doesn't render inline (e.g. **hero-cards** or sidebar-drawer)
  used to show nothing in the global menu; they now load in the overflow Drawer.
- **Modal header is clearly separated.** `PageModal` uses the same header
  treatment as `ModalWrapper` (titled, divider, no footer) for a consistent look.

---

## v0.1.56 — 2026-06-30

### Changed
- **Data Config Builder: the Scope field is a plain text input.** Scope is only
  the identifier the retrieved data is stored under for interpolation
  (`{{scope.field_key}}`), not interpolated content, so it no longer uses the
  rich mention editor — just type the name.

### Fixed
- **Data Config Builder: the last/only data source can now be removed.** The
  remove (trash) action is available on every data source tab, and saving with
  zero data sources persists a cleared `data_config`. Previously the last source
  had no remove button and an empty configuration could not be saved.
- Floor-neutral: both are UI-only changes that add no new backend dependency, so
  `supports.core` stays `>=0.1.28`.

---

## v0.1.55 — 2026-06-29

### Added
- **Rich-text rendering for `text` and `blockquote` content (host issue #56).**
  These fields are now authored as full WYSIWYG (`textarea`) in the CMS, and the
  public renderers (`TextStyle`, `BlockquoteStyle`) display the authored block
  structure — headings, lists, paragraphs, alignment — instead of flattening it
  to a single inline line. Rendering stays XSS- and hydration-safe via a new
  block sanitizer; `<Text>` only becomes a `div` when the content has markup.
  Requires core `>=0.1.28` (which retypes the fields), so `supports.core` is
  raised to `>=0.1.28`.
- **Closable field-help popover.** The field info icon now opens a dismissible
  popover (stays open until closed / click-outside) that shows the help text and,
  for structured fields, the example as a formatted, syntax-aware code block with
  a one-click **Copy** button.

### Changed
- **Mail-config editor grouped by e-mail.** The `sh-mail-config` content fields
  are arranged into one card per e-mail (Welcome, Confirmation, Recovery,
  Password changed, 2FA) with Subject and Body stacked full-width, replacing the
  cramped auto-fill grid that overflowed the subject inputs.

### Fixed
- **Single-line mention editors wrap instead of horizontal-scrolling.** `text` /
  `markdown-inline` fields (e.g. "Welcome: Subject") now wrap long content and
  grow vertically up to a cap, so the value is readable; interpolation tokens
  still never break across lines.
- **Condition-builder datetime picker z-index.** The date/time calendar now
  portals above the condition-builder modal so it is no longer clipped/hidden.

---

## v0.1.54 — 2026-06-29

### Added
- **Type-driven CMS field editors (host issue #56).** The editor is now chosen
  purely from the field **type**: `text` is a single-line `{{`-aware input,
  `markdown-inline` adds inline bold/italic/underline/link, `textarea` is the rich
  WYSIWYG editor (headings, lists, alignment, links) that **accepts Enter** — the
  home for longer / nicely-formatted copy — and the new `code` type opens raw HTML
  in the Monaco editor (`json`/`css`/`markdown`/SQL stay Monaco too). No more
  per-name allowlist; only the structural identifiers `name` / `value` / `title`
  stay plain inputs.
- **Data-config builder shows the standard columns.** The builder now lists the
  always-present row columns (`user_name`, `record_id`, `entry_date`, …) returned
  by the columns endpoint, so you can filter / order by them like any other column.
- **Lockable SQL filter.** The data-config SQL filter is a Monaco editor that is
  **locked (read-only) by default** and unlockable for manual editing.
- **Email "Style" presets** in the mail-config body editor (primary / secondary
  button, strong link, muted text, callout box, inline code) via a palette
  dropdown.

### Fixed
- **Reseeded mails keep their styling.** The `email-*` style presets now persist
  on the real `<a>` / `<p>` / `<h*>` elements through load → edit → save (a global
  Tiptap attribute instead of a span-only mark), so a reseeded mail body no longer
  loses its button / callout styling.
- **Mail links are no longer broken in the editor.** A `{{token}}` inside an
  attribute (e.g. `<a href="{{system.special.reset_link}}">`) stays a literal
  token — chips are only ever created in visible text — so the link markup
  round-trips intact instead of leaking raw tag text.
- **Multiline rich-text fields accept Enter** for newlines, lists, and headings.
- **Condition-builder datetime picker is visible.** The calendar/time popover now
  portals above the modal with a high z-index instead of being clipped/hidden.
- The page / config interpolation picker only appears on fields that actually
  render variables.

## v0.1.53 — 2026-06-29

### Added
- **The `{{` interpolation picker is now global (host issue #56).** Every CMS
  text surface offers the variable picker: the **page / config** content + property
  fields, the **action** subject and body editors, the **data-config** SQL filter,
  and the **custom CSS / Mobile CSS** and **JSON** code editors. The Monaco `{{`
  completion provider now covers `css` and `json` (previously markdown only), so
  any code field that carries variables gets type-`{{`-to-insert too.
- **One modular variable system.** A single `useInterpolationVariables(context, id)`
  hook fetches the catalog from the new unified core endpoint (`context` =
  `section` | `page` | `action` | `global`); the section hook now delegates to it,
  so there is one source of truth for the picker across the whole CMS. The action
  picker offers `recipient.*`, `record.<field_key>` (from the action's selected
  data table) and `system.*`; the page/global picker offers `system.*` + `globals.*`.

### Changed
- **Mail-config & page tokens are namespaced.** The picker on the mail-config page
  (and other pages) offers the `system.*` / `system.special.*` tokens the backend
  actually renders, matching the rewritten seeded auth mail templates.

Depends on core **0.1.26** (the unified `GET /admin/interpolation/variables`
endpoint that backs every context, plus the `system.*` mail namespace), so
`supports.core` is raised `>=0.1.25` → `>=0.1.26`. The backend route is additive
(the legacy section data-variables route still exists), so the backend
`supports.frontend` floor is unchanged.

---

## v0.1.52 — 2026-06-29

### Changed
- **Interpolation v2 — variables are immutable, labels are human (host issue
  #56).** The `{{` variable picker now inserts the stable data-column
  `field_key` (e.g. `{{d.section_230}}`) and shows the column `display_name` as
  a label chip. The chip renders the label, stores `{{field_key}}`, and
  re-parses `{{field_key}}` back into a chip on load, so renaming an input or a
  column changes only the visible label — the stored token never moves and the
  data never forks. The round-trip lives in one place (`mentions.config.ts`), so
  it applies to every field that uses the mention editor (text, markdown-inline,
  textarea, data-config, condition builder, actions).

### Added
- **`{{` variable completion in markdown fields.** Markdown (Monaco) fields now
  offer the same variable picker as the rich-text/inline fields through a Monaco
  completion provider — type `{{` to insert a variable (shows the label, inserts
  the token). `json`/`css` code editors are intentionally excluded.

### Fixed
- **`show-user-input` headers follow the column display name.** Table headers now
  default to the column `display_name` (from the new section `field_labels` map),
  so renaming a column relabels its header automatically instead of showing the
  raw key. `fields_map` stays an explicit override and resolves to a column by
  `field_key` first, then by `display_name`, so an existing mapping survives a
  rename.

Depends on core **0.1.25** (DataVariableResolver token → `field_key`,
render-time `retrieved_data` scope keyed by `field_key`, and the
`show-user-input` `field_labels` payload) and `@selfhelp/shared` **>=1.17.1**
(the `IShowUserInputStyle.field_labels` type), so `supports.core` is raised
`>=0.1.24` → `>=0.1.25`. Pre-release wipe: old name-based interpolation tokens
are not migrated.

---

## v0.1.51 — 2026-06-29

### Fixed
- **Modals are dismissible only via their own close / cancel control by
  default.** Close-on-outside-click and close-on-Escape are now off globally
  (Mantine `Modal` theme defaults + `ModalWrapper`), so an accidental click
  outside no longer discards unsaved edits (e.g. the data-table "Manage"
  editor). A modal opts back in by passing `closeOnClickOutside` /
  `closeOnEscape`.
- **Data browser — the page-level Refresh now actually reloads rows.** The
  Refresh button next to Apply previously refreshed only the table list and
  missed new submissions (rows are fetched per expanded table). It now
  invalidates the whole `admin/data` cache, refreshing the table list and every
  expanded table at once.
- **Data browser refresh is smooth.** A background refetch no longer dims the
  whole table card with a full `LoadingOverlay`; the previous rows stay visible
  (`keepPreviousData`) and the spinning refresh icon signals progress, so a
  refresh no longer looks like a full component reload.

Floor-neutral (no new backend dependency), so `supports.core` stays `>=0.1.24`.

---

## v0.1.50 — 2026-06-29

### Fixed
- **Real-time SSE no longer opens one connection per browser tab.** The
  ACL / impersonation / system-update stream (`/api/auth/events`) and the
  plugin-manager stream (`/api/plugins/events`) are now shared across all tabs
  of a browser through a single elected leader tab (Web Locks + a
  `BroadcastChannel` fan-out); follower tabs hold no network connection. Opening
  several admin tabs no longer exhausts the browser's per-origin connection pool
  and hangs other same-origin requests (the "Data browser hangs with a few tabs
  open" report). On browsers without Web Locks it falls back to a per-tab
  connection that is released while the tab is hidden and reopened on focus.

### Added
- **Opt-in SSE / BFF diagnostics** (`PREVIEW_DIAG=1` /
  `NEXT_PUBLIC_PREVIEW_DIAG=1`), dark by default, for measuring live SSE
  connection counts and per-request proxy latency during an investigation.

Floor-neutral (no new backend dependency), so `supports.core` stays `>=0.1.24`.

---

## v0.1.49 — 2026-06-29

### Added
- **Data-table & column display-name locking (host issue #56).** The data
  browser column editor (`DataTableEditorModal`) now shows an `Auto` / `Manual`
  badge per column and a "Reset to auto" action that clears a manual label so it
  follows the form input name again. A new **table label** editor at the top of
  the same modal renames the whole data table and locks it (a manual rename
  stops the form's display name from overwriting it on save), with its own
  reset-to-auto control. Locked tables show a `Locked` badge in the data browser.
- **CMS section inspector surfaces the data table.** For form sections the
  inspector now shows the effective data-table label, a `Locked` badge when the
  label is admin-locked, and an "Open in Data browser" deep link
  (`/admin/data?tableIds=<id>`), so an editor renaming the form display name can
  see when the data-table label is locked and jump straight to it.

### Changed
- The column display-name PATCH and the new
  `PATCH /cms-api/v1/admin/data/tables/{tableName}/display-name`
  (permission `admin.data.update_tables`) are wired through
  `useUpdateColumnDisplayName` / `useUpdateTableDisplayName`. The admin
  data-table list and column responses now carry a `locked` flag, and
  `getSection` exposes an optional `data_table` block; those contracts first
  ship in core 0.1.24, so `supports.core` is raised `0.1.23` -> `0.1.24`.

## v0.1.48 — 2026-06-26

### Changed
- **Data columns now use an immutable key + human label (host issue #56).** The
  admin data-table column endpoints return `{ id, fieldKey, displayName }`
  instead of `{ id, name }`. The data browser shows the curated `displayName`
  in column headers while reading row values by the stable `fieldKey` (via an
  `accessorFn`, so dotted survey keys are treated as opaque literals, never as
  nested paths). The data-config field pickers and the filter builder now label
  options by `displayName` while storing the `fieldKey`.
- **The CMS variable picker shows display names, inserts stable tokens.** The
  variable picker is a `token => label` map; the mention picker lists the human
  label but inserts the immutable `{{token}}`, so renaming a field's label never
  changes stored interpolation tokens.
- **The variable picker is fetched on demand, not from the section payload.**
  The section inspector now loads the picker from the dedicated
  `GET /cms-api/v1/admin/sections/{sectionId}/data-variables` endpoint
  (`useSectionDataVariables`, REAL_TIME tier, refetched on inspector open /
  window focus) instead of reading `data_variables` off `getSection`. Because
  the backend serves it fresh from the live data-table columns, a column added
  by a later form submission shows up in the picker without re-saving the
  section. `getSection` responses are now `{ section, fields, languages }`.

### Added
- **Edit column display labels.** The "Manage table" modal can rename a
  column's human label without touching its storage key, via the new
  `PATCH /cms-api/v1/admin/data/tables/{tableName}/columns/display-name`
  (gated by `admin.data.update_columns`).

> Requires core `>=0.1.23` (the `field_key`/`display_name` data-column split);
> `supports.core` raised `0.1.21 -> 0.1.23`.

## v0.1.47 — 2026-06-25

### Fixed
- **Mobile Live Preview iframe no longer trips the browser "can escape its
  sandboxing" warning.** The mobile preview frame is trusted first-party content
  (the same-origin `/mobile-preview` image, or the local Expo dev server) that
  needs both `allow-scripts` and `allow-same-origin` — the latter so the app can
  read its own `sessionStorage` preview-session cache. Because those two flags
  together already negate the sandbox, the `sandbox` attribute provided no
  isolation while emitting the console warning, so it has been removed. No change
  to behavior; adds no new core dependency, so `supports.core` stays `>=0.1.21`.

## v0.1.46 — 2026-06-25
 - fix mobiel preview reload in produciton

## v0.1.45 — 2026-06-25

### Fixed
- **Switching browser tabs no longer restarts the mobile Live Preview.** The
  mobile iframe remains mounted while its preview tab is in the background, so
  returning preserves navigation, scroll position, and transient app state.
  The Mobile toggle and reload controls still provide explicit teardown and
  restart behavior.

## v0.1.44 — 2026-06-25

### Fixed
- **Managed local instances can reach the installed mobile preview on the
  frontend port.** The Next.js server now proxies same-origin
  `/mobile-preview/*` requests to the private `mobile-preview:8080` Docker
  service, matching the production Traefik path and avoiding a broken 404 on
  `/mobile-preview/version.json`.

## v0.1.43 — 2026-06-24

### Fixed
- **The mobile preview's bottom menu is no longer cut off.** The device frame is
  now sized to the body height **minus its own bezel chrome**, so the full phone —
  including the bottom navigation tab bar — fits without the bottom being clipped.
  The framed device is also centred vertically in its column.
- **The mobile preview frame now sits in the same inset as the web pane.** The
  frame area subtracts the stage's own 16px padding on both axes (the
  `useElementSize` body size is padding-inclusive), so the device bezel no longer
  overflowed its column top and bottom — it now shares the exact 16px margin and
  gap as the web preview on every side.

### Changed
- **The mobile preview device bezel is back.** The v0.1.42 flat web-style card is
  replaced again by the dark, rounded phone/tablet bezel (drop shadow + matching
  corner radii) so the preview reads as a real device, like the standalone mobile
  web image. The header device/orientation controls and instant (no-reload)
  device switching are unchanged.

## v0.1.42 — 2026-06-24

### Changed
- **The Live Preview controls are reorganised into the top header.** The device
  (phone / tablet), orientation (portrait / landscape), and the mobile-only
  reload now sit on the **right** of the header; the **Mobile** and **Draft**
  toggles, **Refresh both**, and **open in new tab** moved to the **left**, next
  to the page keyword and dev/version badges. The device controls show only while
  the mobile pane is on and available.
- **The mobile preview now uses the same clean frame as the web pane.** The
  v0.1.41 dark device bezel is replaced with a card that matches the inline web
  pane exactly — same 1px border, rounded corners, body background and clipped
  overflow — and the framed iframe fills the full body height beside it, so the
  two panes read as a consistent pair.

## v0.1.41 — 2026-06-24

### Added
- **The Live Preview remembers your device-frame controls.** The chosen device
  (phone / tablet), orientation (portrait / landscape), and whether the mobile
  pane is shown now persist across a reload of the preview tab instead of
  resetting to phone / portrait / shown every time.

### Fixed
- **"Refresh both previews" now actually refreshes the web pane.** The web pane
  renders cached page content, so remounting it on its own just replayed the
  cache and recent edits never appeared. Refresh now invalidates the
  page-content cache (the same key the editor's own save mutations use) before
  remounting, so the web pane refetches the live page. The mobile frame still
  clean-remounts at the current page. No contract change.
- **The mobile device frame is no longer cut off.** It is now sized to fit the
  space below its (now compact) controls, so the controls no longer push the
  bottom of the frame past where the surrounding body clipped it.
- **Draft is no longer re-forced on every open.** The preview still defaults to
  draft the first time it is ever opened, but afterwards your saved choice is
  kept — a deliberate "Published" preview is no longer flipped back to draft on
  reload.

### Changed
- **The mobile preview now sits in a device bezel.** The right-hand pane is
  wrapped in a dark, rounded phone/tablet frame (matching the standalone mobile
  web image's device frame) instead of a thin 1px border, so the preview reads
  as a real device. Phone and tablet use a slightly different corner radius.
  Visual only — no behaviour change.

## v0.1.40 — 2026-06-24

### Fixed
- **The Live Preview no longer freezes (or empties the mobile menu) when the
  language changes.** Pushing the language to the embedded mobile frame over the
  bridge made the frame rotate its token and refetch everything; under the two-way
  echo this looped into a request storm that hung the preview on "Starting up…",
  flooded the console (the browser logged a navigation-throttle warning) and left
  the mobile drawer/tab menu empty. The preview now drives the mobile **language**
  one way — by reloading the mobile frame at the chosen language — instead of
  syncing it live, so there is nothing to loop on. **Theme (light / dark / auto)
  still syncs live both ways with no reload.** No contract change.

### Changed
- **Switching the preview language now reloads the mobile pane** (a brief
  "Starting up…") instead of updating it in place. The web pane still updates
  instantly; the mobile frame remounts at the new language. Switching the colour
  scheme still updates both panes live with no reload.

## v0.1.39 — 2026-06-24

### Added
- **Theme and language are now shared between the two preview panes.** Switching
  the colour scheme (light / dark / auto) or the language in the web pane updates
  the mobile frame, and switching them in the mobile profile updates the web pane —
  both ways, with no reload, so the previews always match. Requires
  `@selfhelp/shared >= 1.15.3` and mobile `>= 0.1.17`.

## v0.1.38 — 2026-06-24

### Changed
- **The mobile device controls now sit on a floating pill over the mobile pane.**
  The phone/tablet and portrait/landscape switches plus a mobile-only reload moved
  off the top toolbar onto a small rounded bar directly above the phone frame, so
  it is clear they belong to the mobile preview. The top toolbar keeps only the
  shared controls (Mobile toggle, Draft, Refresh both, open-in-new-tab).
- **The avatar / profile menu now navigates inside the preview.** Choosing
  "Profile" (or any profile-link page) from the header avatar drives the preview —
  the profile page appears in **both** the web pane and the mobile frame — instead
  of navigating the whole admin app away and dropping the mobile frame.
- **Clearer first-load message for the mobile preview in development.** While the
  Expo dev bundle compiles on the first open, the mobile frame now says so under
  the spinner instead of showing an unexplained, seemingly stuck loader.

### Fixed
- **Reloading only the mobile preview no longer sticks on a perpetual spinner.**
  The mobile frame now remounts only once a fresh preview code has been minted
  (after a mobile reload, a "Refresh both", or returning to a hidden tab), instead
  of briefly remounting onto the already-consumed code and wedging the cross-origin
  Expo dev frame until the tab was hidden and shown again.

## v0.1.37 — 2026-06-24

### Changed
- **The Live Preview web pane is now built directly into the page — it is no
  longer an iframe.** The desktop preview renders the real website (header menu,
  page content and footer) inline next to the mobile frame, so it loads faster (no
  second app instance), always works even when the mobile preview is offline, and
  feels like browsing the live site.
- **Navigation stays in sync both ways, with no reload.** Clicking a link or button
  in the web pane navigates the preview and moves the mobile frame to the same
  page; a navigation on mobile moves the web pane too. The master
  `/admin/preview/<keyword>` URL updates in **both** directions, so the current
  page stays shareable and survives a reload.
- **Cleaner toolbar.** Removed the web size selector and the toolbar language
  picker — the web pane fills the space and language is changed from each pane's
  own controls (web header selector / mobile profile). The toolbar now has the
  Mobile toggle, the Draft switch, Refresh, and open-in-new-tab. The mobile pane
  keeps its phone/tablet × portrait/landscape device frame (its device controls
  moved onto a floating pill over the mobile pane in v0.1.38).

### Removed
- The separate web-preview iframe and its responsive-width control, plus the
  manual Stop control (the web pane is always live; the mobile frame auto-pauses
  only while the tab is hidden).

These are floor-neutral Live Preview changes (no new backend dependency — the web
pane reuses the existing public content API and the mobile pane the existing mint
endpoint + bridge), so `supports.core` stays `>= 0.1.21`. Pairs with the
`selfhelp-mobile-preview` image `>= 0.1.15`.

---

## v0.1.36 — 2026-06-24

### Fixed
- **Opening DevTools (or losing window focus) no longer pauses the preview.** The
  preview frames now unload **only when the browser tab is actually hidden** (or
  you press **Stop**) — not when the window merely loses focus — so opening
  developer tools, or clicking another window, keeps both frames live.
- **"Refresh mobile" no longer sticks on an endless loading spinner.** Refreshing
  the mobile frame on its own now does a clean **unmount → remount** with a fresh
  preview session (the same recovery the tab-visibility resume does), instead of
  an in-place reload that could wedge the cross-origin Expo dev frame.
- **Minting the mobile preview session no longer hangs silently.** A failed or
  timed-out mint (e.g. a cold dev route-compile or a backend mid-restart) now
  **auto-retries** and, if it still fails, shows an inline **error + Retry** in the
  device frame instead of a spinner that never resolves — what previously read as
  "`/api/mobile-preview/session` never returns" on refresh / toggling mobile.
- **"Back to editor" is fast again.** Returning now lands on the page you are
  **currently** viewing (not the launch page). In production the editor route's
  RSC payload is **prefetched** while you preview, so the return is near-instant;
  in development the editor's **Turbopack compile is warmed in the background**, so
  you no longer pay the ~10 s cold-compile stall on the first return.

### Changed
- **The synced page is mirrored into the address bar.** As you navigate inside the
  preview, the master URL updates to `/admin/preview/<keyword>`, so the current
  page is **shareable** and **survives a reload** (both frames reopen on it).
- **A frame that (re)loads re-syncs to the canonical page.** When either frame
  finishes (re)loading it announces itself and the shell pushes the current
  keyword to it, so "navigate in the web frame → see it on mobile too" now holds
  even across a mobile re-mint / HMR reload (no more drifting apart).
- **Mobile in-frame debug FAB shown in the preview.** The floating "D" debug
  button is available inside the embedded mobile frame again (logs / queries /
  auth / server / info); the shell top bar still owns the device chrome.

These are floor-neutral Live Preview fixes (no new backend dependency), so
`supports.core` stays `>= 0.1.21`. Pairs with the `selfhelp-mobile-preview` image
`>= 0.1.15` (in-frame debug FAB + app-wide off-menu modals + status-aware page
errors).

---

## v0.1.35 — 2026-06-24

### Changed
- **CMS Live Preview — synchronized web ↔ mobile navigation.** The shell now owns
  the **canonical preview page**: clicking a link in either frame reports the new
  page up to the shell, which drives the **other** frame to the same CMS keyword,
  so web and mobile never drift apart — a clean QA flow. Sync uses a small
  `postMessage` **preview bridge** (the new `@selfhelp/shared` `1.15.2` contract):
  a `PreviewShellBridge` mounted in the public website shell reports navigations
  and accepts soft "navigate to keyword" commands (no reload), with a per-frame
  loop guard so the two frames never ping-pong. A keyword that doesn't exist on
  the other platform shows that platform's normal "page not found" state.
- **Live Preview toolbar redesign — one control bar, frames-only canvas.** All
  controls live in the top bar: shared **Show Web** / **Show Mobile**,
  **Draft/Published**, **Reload both**, and **Stop / Live reload**; a **Web** group
  (responsive width Full / Desktop / Tablet / Mobile, **open in new tab**, and
  **refresh web only**) and a **Mobile** group (device, orientation, **language**,
  and **refresh mobile only**). Below the bar there is nothing but the preview
  frames; when only one frame is shown it takes the full width.
- **Independent refresh + non-reloading resize.** Separate **web** and **mobile**
  reload keys mean *Refresh web* / *Refresh mobile* / *Reload both* act
  independently, while changing a device size or orientation only **resizes** the
  frame (no reload). The **Draft** toggle updates both frames.
- **Per-frame language handling.** The **mobile** frame gets a language selector in
  the toolbar (it has no in-frame picker); the **web** frame keeps its own in-page
  language control and reports its active locale back to the toolbar as a
  **read-only badge**, so it's always clear which language each frame is showing.
- **Iframe sandboxing.** Both preview iframes run sandboxed
  (`allow-scripts allow-same-origin allow-forms allow-popups`, no top-navigation).

This release adopts `@selfhelp/shared` `^1.15.2` and pairs with the
`selfhelp-mobile-preview` image `>= 0.1.14` (which renders the matching mobile
bridge + draft banner). It adds **no** new backend dependency, so `supports.core`
stays `>= 0.1.21`.

---

## v0.1.34 — 2026-06-24

### Changed
- **CMS Live Preview — one shared control bar, frames-only canvas.** The top bar
  (with the back button) now hosts every control: shared **Show Web** / **Show
  Mobile** toggles, the **Draft** (vs published) switch, **Reload**, and a
  **Stop / Load** button, with the per-platform groups (Web: responsive width +
  open-in-new-tab; Mobile: device / orientation / language) directly beneath. The
  area below the bar holds nothing but the preview frames. The **Draft** toggle
  is now shared: it re-mints the mobile pane **and** writes the `sh_preview`
  cookie so the same-origin web pane (which resolves preview at SSR) matches.
- **Live Preview no longer freezes dev — iframes are unloaded when idle.**
  Embedding two live apps in iframes makes each one its own live-reload client,
  which in development could starve the Next/Expo dev server and block recompiles
  while the preview tab was open. The frames are now **automatically unloaded
  when the tab is hidden** and, in development, while the browser is unfocused
  during IDE work (then remounted on return). They can also be unloaded on
  demand with **Stop** — both free the dev servers immediately. Combined with the
  mobile image's reload-resilient session cache, reloads and HMR no longer brick
  the preview or make the UI unresponsive, in dev **and** production.
- **"Live preview" moved to the page-sections toolbar; "Preview Page" → "Open web
  page".** The **Live preview** button now sits in the sections toolbar next to
  **Add Section** / **Edit Page**, and the old **Preview Page** button is renamed
  **Open web page** (with an external-link icon) to make the split clear: *Open
  web page* is a plain link to the live public page (web only), while *Live
  preview* is the full web + mobile studio.

### Fixed
- **Login submit button & links are readable in dark mode.** The seeded neutral
  **`dark`** accent (which renders near-black) made the submit button and the
  reset/register links blend into a dark-mode background. The renderer now treats
  a `dark`/`black` accent **adaptively**, so the button keeps body/contrast
  colours and the links fall back to the theme link colour — light mode is
  unchanged. (No backend change: the seeded `color` default stays `dark`.)

### Removed
- **Mobile Preview panel removed from the page inspector.** The right-side
  inspector no longer embeds the quick-snippet Mobile Preview panel; the
  full-screen **Live preview** (now in the sections toolbar) is the single place
  to preview web + mobile.

---

## v0.1.33 — 2026-06-23

### Added
- **Full-screen CMS Live Preview (test the real flow in a device frame).** A new
  **"Live preview"** button in the page editor header opens a dedicated,
  chrome-free preview surface (`/admin/preview/<keyword>`) in a **new tab**.
  Unlike the inspector's quick-snippet panel, this is for walking the **real
  flow**: the one-time preview code is minted **without a page scope**, so the
  mobile pane allows **free navigation** through the app (still GET-only, still
  the read-only render allowlist), starting on the page you launched from. Pick
  the device (**phone / tablet**) and **orientation** (portrait / landscape) —
  the mobile column **grows/shrinks** to the device frame **without reloading**
  (so in-app navigation state is preserved), defaulting to **phone portrait**. A
  **Draft** toggle re-mints to render published vs unpublished-draft content, and
  an optional side-by-side **Web (desktop)** pane embeds the same page in the web
  frontend for comparison. Gated by the new **`admin.mobile_preview.view`**
  permission (server-checked on the route, client-checked on the editor entry),
  so the surface only exists for CMS preview — never on normal public pages
  (core `>=0.1.21`).

### Changed
- **Page-editor Mobile Preview panel — tidier toolbar, unchanged behaviour.** The
  inspector's Mobile Preview panel (still collapsed by default) groups its
  device / orientation / language / draft controls into a clean bordered toolbar.
  Its quick-snippet behaviour is unchanged; the new full-screen Live Preview is
  the place to test the real flow.

---

## v0.1.32 — 2026-06-23

### Added
- **Mobile preview in System Maintenance — see, install/enable, and update.** The
  *Current instance* table now shows the installed **Mobile preview** image
  version (from the core's `mobile_preview_version`), or a **"Not installed"**
  badge for instances without it. A new **"Update / enable mobile preview"**
  section mirrors the frontend-only update lane: a registry-fed target picker,
  **Check mobile preview compatibility** (preflight), and a request that
  **installs/enables** the optional `selfhelp-mobile-preview` image on instances
  that predate default provisioning, or **updates** it to a newer compatible
  version. A `mobile_preview_compatibility` preflight error blocks a preview the
  running core cannot satisfy; the request reuses `admin.system.update`, never
  sends an `instance_id`, and is locked while any other update is in flight. Adds
  the `useMobilePreviewUpdateReleases` / `useMobilePreviewUpdatePreflight` /
  `useRequestMobilePreviewUpdateMutation` hooks (core `>=0.1.20`).

### Changed
- **Mobile preview panel auto-resolves its origin (zero-config live-reload).** The
  page-editor Mobile Preview panel no longer needs `NEXT_PUBLIC_MOBILE_PREVIEW_ORIGIN`
  to be set: it probes, in order, an explicit env override → the installed image
  at `/mobile-preview` → (in `next dev` only) the Expo dev server at
  `http://localhost:8081`, and shows the first available one (with a "live-reload
  dev" badge for the dev server). Set the env var only to **override** the
  auto-resolution. When neither an image nor a dev server answers, the panel shows
  the graceful "unavailable" card pointing at System Maintenance to enable the
  service — it never blocks the editor.

### Fixed
- **Page-editor mobile preview now actually loads.** The preview iframe stayed
  blank with a *"Permission metadata missing for API call:
  /api/mobile-preview/session"* error because the session mint called the raw
  `apiClient`, which the permission-aware request guard rejects. The mint now goes
  through `permissionAwareApiClient` using the new `ADMIN_MOBILE_PREVIEW_SESSION`
  endpoint (gated by `admin.mobile_preview.create`), so it carries the required
  permission metadata and the one-time code is minted on load and on every reload.

## v0.1.31 — 2026-06-23

### Added
- **Mobile preview in the page editor.** A new **Mobile preview** section in the
  page inspector (`MobilePreviewPanel`) embeds the `selfhelp-mobile-preview` web
  image in an iframe so editors see the current page rendered as the mobile app,
  with device (phone/tablet), orientation, language, and draft toggles. It mints
  a short-lived, single-use preview code through a new protected BFF route
  (`POST /api/mobile-preview/session`) that forwards to the core admin mint
  endpoint with the admin's server-side JWT — the admin token never reaches the
  iframe; only the opaque one-time code does. The preview origin is configurable
  via `NEXT_PUBLIC_MOBILE_PREVIEW_ORIGIN` (default `/mobile-preview`; point it at
  a running Expo dev server such as `http://localhost:8081` for live-reload
  development). When no preview is deployed (the `<origin>/version.json` probe
  404s) the panel shows a graceful "unavailable" state instead of an error.
  Requires core ≥ 0.1.19 (the mobile-preview session endpoints) and
  `@selfhelp/shared` ≥ 1.14.25 (the preview-session contract types).

### Changed
- Bumped `@selfhelp/shared` to `^1.14.25` for the mobile preview-session types
  (`IMobilePreviewSessionRequest` / `IMobilePreviewSessionData`).
- Raised the `release-manifest.json` `supports.core` floor `>=0.1.17` → `>=0.1.19`
  (the page-editor preview depends on the core mobile-preview mint endpoint).

---

## v0.1.30 — 2026-06-23

### Fixed
- **Anonymous preview no longer 401-loops the public site.** The backend
  (core ≥ 0.1.18) now rejects an anonymous `preview=true` with `401`. The
  long-lived, admin-set `sh_preview` cookie can outlive a session (an admin
  enables preview, then logs out or the session expires), which left every
  anonymous SSR render requesting the unpublished draft and failing. Preview is
  now gated on a live session: `resolvePreviewSSR` only reports preview when an
  auth/refresh cookie is present, and `clearAuthCookies` (logout + session
  expiry) clears `sh_preview`. Anonymous visitors always get the published view.
  Mirrors the mobile client's preview-policy gate. Requires core ≥ 0.1.18.

### Removed
- **Dead form-submit success toast.** `useFormSubmission` read
  `response.data.success`/`message`, which the backend submit/update responses
  never send, so the toast never fired. Removed the dead branch; success
  feedback (redirect / inline confirmation) remains owned by the FormUserInput
  renderer, and the affected caches are still invalidated on success.

---

## v0.1.29 — 2026-06-22

### Fixed
- **`select` now shows its label.** The `select` style has always had a `label`
  field in the CMS, but `SelectStyle` never passed it to Mantine, so the field
  rendered with no caption (unlike `combobox`). The label now renders for both
  single and multi-select. Requires `@selfhelp/shared` ≥ 1.14.19 (which adds
  `ISelectStyle.label`).

---

## v0.1.28 — 2026-06-22

### Added
- **Form / interactive style fields render (capability pass).** `number-input`
  honours `prefix` / `suffix` / `thousand_separator` / `allow_negative` /
  `hide_controls`; `color-input` honours `with_eye_dropper` / `disallow_input` /
  `with_preview`; `tabs` honours `grow` / `justify` (on the tab list) +
  `keep_mounted` / `placement`; `switch` honours `with_thumb_indicator` +
  `thumb_icon` (icon picker); `text-input` + `textarea` honour `shared_max_length`
  (HTML `maxLength`); `progress-root` honours `shared_radius`. Requires
  `@selfhelp/shared` ≥ 1.14.17.
- **Inline rich-text in CMS content now renders on the frontend.** The `text`,
  `blockquote`, and `list-item` styles preserve the author's inline formatting
  (bold / italic / underline / link) from `markdown-inline` fields instead of
  stripping it. They render via the shared `renderRichInline` helper (XSS-stripped,
  stray markdown block tags flattened to inline, hydration-safe), so **Ctrl+B bold
  authored in the CMS shows on the page** and a stray `<p>` wrapper no longer
  prints as literal tags.
- **CMS authoring affordance + gating.** The section inspector enables the
  rich-text shortcuts (Ctrl/⌘ + B/I/U) **only** for `markdown-inline` fields and
  shows a compact `Rich text:` hint (`Kbd`) with the shortcut keys, so authors
  see exactly where formatting is allowed. Plain `text` fields disable the
  shortcuts so no `<strong>` is ever saved into a slot meant to stay plain.
- **New media / interactive style fields render.** `image` honours `fallback_src`
  (shown when the main source fails to load), `figure` can carry a built-in
  `img_src`/`alt`, `link` supports `shared_color` + `web_link_underline` +
  left/right icons, `action-icon` exposes `aria_label`, `spoiler` takes a
  `shared_color` control colour, and `audio`/`video` honour the `has_controls` /
  `media_loop` / `media_autoplay` (+ `media_muted` / `poster_src` for video)
  playback toggles.

### Changed
- `TextStyle`, `BlockquoteStyle`, and `ListItemStyle` render the safe inline subset
  via the shared `renderRichInline` helper instead of `DOMPurify`-stripping all tags.

### Fixed
- **`carousel` arrows did nothing and slides showed as tiny thumbnails.** The
  `web_carousel_slide_size` percentage slider is saved as a bare number (e.g.
  `100` meaning 100%), but Mantine reads a unit-less `slideSize` as pixels, so
  every slide collapsed to ~100px, all slides fit the viewport, and the controls
  had nothing to scroll. The renderer now expresses a bare number as a percentage
  (values that already carry a unit are untouched) and constrains slide media to
  the carousel height when one is set, so the arrows page through full-size,
  non-clipped slides.
- **`slider` / `range-slider` ignored `css` / `css_mobile` and spacing when they
  had no label.** The section class + spacing were only applied to the
  `Input.Wrapper`, which is skipped when there is no label/description, so a
  label-less slider silently dropped the custom-styling escape hatch. The control
  itself now carries the section class + spacing in that case (matching
  `rating` / `progress` / `segmented-control`).
- **`file-input` drag-and-drop zone was unreadable in dark mode.** The dropzone
  border, hover background, and upload icon were hard-coded light hexes
  (`#ced4da` / `#f8f9fa` / `#868e96`) that washed out on a dark background. They
  now resolve through theme-aware Mantine CSS variables so the dropzone is legible
  in both colour schemes.
- **`html-tag` style rendered an empty element.** In content-only mode the text was
  passed as a React prop (so it landed as a bogus `content="…"` DOM attribute on
  e.g. `<mark>`) instead of as the element's children — the tag rendered empty. It
  now renders the sanitized text as children.
- **Rich-inline content no longer triggers a React hydration mismatch.**
  `renderRichInline` now renders the sanitized HTML via a hydration-safe
  `dangerouslySetInnerHTML` span instead of `html-react-parser`, which mismatched
  server/client markup for content containing links.
- **`image` fallback now triggers under SSR.** A fast 404 could fire the `<img>`
  `error` on the server-rendered markup before hydration attached Mantine's
  `onError`, so the broken image stuck. The renderer now also detects an
  already-broken image on mount and swaps to `fallback_src` explicitly.

## v0.1.27 — 2026-06-22

### Changed
- **Layout styles are now cross-platform configurable (web + mobile).** The layout
  renderers read the promoted `shared_*` fields instead of the old `web_*` ones so a
  single authored value drives both platforms: `flex`, `group`, `stack`, `grid`,
  `grid-column`, `center`, `simple-grid` read `shared_width`/`shared_height`;
  `scroll-area` reads `shared_height`; `grid`/`simple-grid` read `shared_cols`;
  `grid-column` reads `shared_grid_span`/`shared_grid_offset`/`shared_grid_order`/
  `shared_grid_grow`; `center` reads `shared_miw`/`shared_mih`/`shared_maw`/`shared_mah`;
  `space` reads `shared_orientation`; `divider` reads `shared_divider_variant`/
  `shared_divider_label_position`; `paper` reads `shared_border`. Platform-only
  richness stays web-only (`grid.web_grid_overflow`, `center.web_center_inline`,
  `scroll-area` scrollbar props, `paper.web_paper_shadow`). Pairs with
  `@selfhelp/shared` `1.14.12` and backend migration `Version20260622063129`.

### Added
- **`paper` gained an optional auto-styled `title`.** When empty the surface renders
  exactly as before (a plain `Paper`); when filled, the renderer draws a styled
  heading above the content (HTML-stripped to plain text). It never creates a child
  section — it only changes how this one section is drawn. (`PaperStyle.tsx`)
- **`simple-grid` gained responsive web column overrides + a horizontal gap.** The
  base column count is the cross-platform `shared_cols`; the new web-only
  `web_cols_sm`/`web_cols_md`/`web_cols_lg` (clearable selects = inherit base) build a
  Mantine responsive `cols` object, and `shared_gap` now drives horizontal spacing
  while `shared_vertical_spacing` drives row spacing. Replaces the old
  `web_breakpoints`/`web_spacing` handling. (`SimpleGridStyle.tsx`)

### Removed
- **`container` and `paper` dropped `web_px`/`web_py`.** Padding now comes from the
  portable `shared_spacing` control (renders on web + mobile); the renderers keep a
  fixed inner `padding="md"` default. (`ContainerStyle.tsx`, `PaperStyle.tsx`)

---

## v0.1.26 — 2026-06-19

### Fixed
- **CMS `css` escape hatch now actually overrides Mantine on Card/Paper-based
  styles (and every other core component).** The root layout and the slug shell
  imported the **unlayered** `@mantine/core/styles.css` on top of the *layered*
  `@mantine/core/styles.layer.css` already loaded by `globals.css`. Unlayered
  rules beat every `@layer utilities` rule, so author-picked Tailwind classes in
  the section `css` field (e.g. `bg-blue-500 rounded-xl shadow-md text-white p-4`
  on a `card`) were silently ignored — Mantine's own background/radius/padding
  always won. Removed the redundant unlayered core import in both
  `src/app/layout.tsx` and `src/app/[[...slug]]/SlugLayout/SlugShell.tsx`;
  Mantine core stays fully styled via the layered copy, now in `@layer mantine`
  where the `css` field's `@layer utilities` classes can override it. Verified
  live on desktop + small-screen web in light and dark.

### Removed
- **`card` dropped the redundant `web_card_padding` field.** It duplicated the
  portable `shared_spacing` padding (which renders on web + mobile), so the
  renderer now keeps a fixed Mantine `padding="md"` inner default (also the
  `Card.Section` image-bleed reference) and authors tune padding through the
  shared **Spacing** control. Pairs with `@selfhelp/shared` `1.14.11` and backend
  migration `Version20260619205908`. (`CardStyle.tsx`)

---

## v0.1.25 — 2026-06-19

### Changed
- **`card`, `card-segment`, `checkbox`, `chip`, `code`, `title` renderers follow
  the backend style polish wave** (requires core `>= 0.1.15` + `@selfhelp/shared`
  `1.14.9`):
  - **card** — optional auto-styled `title` (heading, HTML-stripped) and
    `img_src` (top image via the asset picker) render only when filled; border is
    the cross-platform `shared_border` (was `web_border`) and the card now honours
    `web_card_padding`.
  - **card-segment** — reads `shared_border` (Mantine `withBorder`) and
    `web_segment_inherit_padding` (Mantine `inheritPadding`).
  - **checkbox** — label side reads `shared_label_position` (was
    `web_checkbox_label_position`).
  - **chip** — reads `shared_chip_variant` (was `web_chip_variant`) and sanitizes
    the `label` plain-text slot with `stripHtmlTags`.
  - **code** — block toggle reads `code_block` (was `web_code_block`) and applies
    the new `shared_radius` to the block corners.
  - **title** — reads `title_order` (was `web_title_order`), `shared_line_clamp`
    (was `web_title_line_clamp`) and the new `shared_color`.

---

## v0.1.24 — 2026-06-19

### Changed
- **`accordion` / `accordion-item` renderers follow the backend accordion polish
  wave** (requires core `>= 0.1.15` + `@selfhelp/shared` `1.14.8`):
  - `AccordionStyle` reads the promoted cross-platform `shared_accordion_variant`
    (was the web-only `web_accordion_variant`) for the Mantine `variant`.
  - `AccordionItemStyle` renders the new optional `description` content field as a
    dimmed subtitle under the item label (empty = unchanged), and sanitizes the
    `label` + `description` plain-text slots with `stripHtmlTags`.

---

## v0.1.23 — 2026-06-19

### Changed
- **`alert`, `badge`, `avatar`, `button` and `login` renderers follow the
  backend style polish wave** (requires core `>= 0.1.15` + `@selfhelp/shared`
  `1.14.7`):
  - **button** — reads the cross-platform `shared_variant` instead of the removed
    `web_variant`, and now falls back to the external `url` field when no internal
    `page_keyword` is set.
  - **badge** — reads `shared_variant` (with the optional web-only `web_variant`
    override taking precedence) and renders a circle when the new `circle` toggle
    is on.
  - **avatar** — reads `web_variant` (was the stale `web_avatar_variant`) and
    derives initials + an auto colour from the new `name` field when no image is
    set.
  - **alert** — reads the cross-platform `closable` toggle (was the web-only
    `web_with_close_button`).
  - **login** — renders the optional `subtitle` under the title and takes the
    submit-button colour from `shared_color`; the dead `type` field read was
    removed. The "Forgot password?" and "Create account" links now also use the
    authored `shared_color` so the button and its links stay visually consistent.
- New focused renderer tests cover each of the above (`ButtonStyle`,
  `BadgeStyle`, `AvatarStyle`, `AlertStyle`, `LoginStyle`).

### Fixed
- **Section inspector property/override selects are always clearable.** A select
  for a property or `shared_*`/`web_*`/`mobile_*` override (e.g. badge
  `web_variant`) could be seeded with `config.clearable: false`, which hid the
  clear (×) button and stranded an overridden value with no way to revert it.
  `SectionPropertyField` now forces `clearable: true`, so clearing an override
  falls back to the inherited/shared value and clearing a shared field reverts to
  the style default. Covered by a focused `section-field-connectors` test.

## v0.1.22 — 2026-06-18

### Added
- **Web renderers for the last five established catalog styles** that were
  previously falling through to `UnknownStyle`: `entry-list`, `entry-record`,
  `loop` (backend-hydrated children wrappers), `entry-record-delete` (a
  destructive button with a confirmation modal wired to the shared
  `useDeleteFormMutation`), and `version` (a no-op diagnostic surface that
  mirrors the mobile renderer). Every `web`/`both` style in the shared registry
  now has a real core renderer.
- **Exhaustive web renderer parity test** (`BasicStyle.test.tsx`): any
  `web`/`both` style in `@selfhelp/shared` that lacks a `STYLE_IMPLS` entry now
  fails CI instead of silently rendering `UnknownStyle`, mirroring the mobile
  `registry-parity` guard.

### Changed
- **Compatibility floor raised to core `>=0.1.15`** (`release-manifest.json`):
  this frontend now depends on the backend mobile-rendering style-schema
  contract (style `renderTarget`, the required per-field `scope` that drives
  inspector grouping, and the `shared_`/`web_` field taxonomy with the duplicate
  `pages.id_platform` removed).

---

## v0.1.21 — 2026-06-18

### Added
- **Blocking lint & test CI gates.** A type-aware ESLint flat config
  (typescript-eslint) is now enforced: ESLint (`--max-warnings=0`) and the Vitest
  suite must pass on every PR/push and again before any tagged Docker
  publish/GitHub release.

### Changed
- **React Query keys for the page list, public page content, page
  sections/fields, page versions, unpublished changes, the admin section
  utilities and the cache stats/health views now come from one registry**
  (`REACT_QUERY_CONFIG.QUERY_KEYS`), so a writer's invalidation can no longer
  drift from a reader's key. As part of this, clearing the API-routes cache now
  refreshes the cache stats/health cards (it previously invalidated a key no
  view subscribed to, so the cards stayed stale until reload).
- Centralized permission-aware API request building, single-sourced the
  admin-session route prefixes, and renamed the permission CRUD helpers /
  extracted the permission bit constants — no behavior change.
- **Condition builder is easier to read and use.** Scoped, theme-aware styling
  gives the rule rows consistent alignment and spacing and wraps each AND/OR
  group in a subtle card outline in both light and dark mode (the builder
  previously shipped only structural CSS and looked cramped/misaligned inside the
  admin modal).
- **CMS style names are now kebab-case (cross-repo rename).** The camelCase CMS
  style names were renamed to kebab-case in lockstep with `@selfhelp/shared`
  1.8.0 (which moved the `style_name` discriminator) and the backend `styles`
  rows: `resetPassword`→`reset-password`, `twoFactorAuth`→`two-factor-auth`,
  `noAccess`→`no-access`, `notFound`→`not-found`, `entryList`→`entry-list`,
  `entryRecord`→`entry-record`, `entryRecordDelete`→`entry-record-delete`,
  `showUserInput`→`show-user-input`, `refContainer`→`ref-container`,
  `dataContainer`→`data-container`, `multiSelect`→`multi-select`. The
  `BasicStyle` dispatcher keys, the local `TStyleName` union and the
  `MANTINE_COMPONENT_MAP` lookup were updated to match; camelCase JS identifiers
  (`AuthApi.resetPassword()`, the `multiSelect` field-config flag, the
  `RefContainerStyle` component) are intentionally unchanged. Sections reference
  styles by FK id, so the DB side is a metadata rename, not a content migration.
- Bumped the `@selfhelp/shared` dependency to `^1.8.0` to pick up the kebab-case
  style contract.
- **CMS identifier naming conventions are documented in `AGENTS.md`** as a
  cross-repo contract so backend seeds/DB, `@selfhelp/shared`, the frontend
  `BasicStyle`/`FieldRenderer`, and the mobile renderers stay in lockstep:
  **style names → `kebab-case`**, **field names → `snake_case`**, **field types →
  `kebab-case`**.

### Fixed
- **Editing a page or its sections now refreshes the screen reliably.** Page and
  section mutations (create / update / move / remove / delete, add-section) now
  invalidate the same centralized query keys the read hooks subscribe to, so the
  editor, the section tree and the public page reflect a change immediately
  instead of occasionally showing stale content until a manual reload.
- **"Too many re-renders" crash in the condition builder is gone.** The
  `ConditionBuilderModal` (reached from a section field and from the Actions page
  "New Action" flow) and the `MenuPositionEditor` synced state from props during
  render keyed on objects that were rebuilt every render, which looped forever.
  They now use React's guarded "adjust state while rendering" pattern keyed on
  stable values only.
- **`/no-access` is no longer redirected to `/auth/no-access`.** The static
  fallback keyword map used snake_case keys while the CMS keywords are
  kebab-case, so the lookup 404'd and bounced to the auth route; the canonical
  `/no-access` (and `/no-access-guest`) URLs now resolve and render directly.
- **No more light flash on reload in auto dark mode.** The Mantine color-scheme
  bootstrap is now inlined into `<head>` (it ran from an external script that
  executed after first paint), and is emitted once per page instead of once per
  SSR stream flush, so an `auto` + OS-dark visitor paints dark on the first frame.
  The bootstrap now also defaults to `auto` (resolving the OS preference) rather
  than `light` when no choice is saved, and the resolved choice is persisted to
  the `sh_color_scheme` cookie on the first visit — so a brand-new OS-dark
  visitor no longer flashes light-then-dark, and the preference is initialised
  instead of being re-derived on every reload.
- **Adding a section now selects it and flags the page as publishable.** The
  create endpoint returns the new section(s) as an array; the extractor now reads
  that shape (selecting the first when several are added), and every section
  mutation invalidates the unpublished-changes query so "Publish Changes" lights
  up immediately instead of after the 30s poll.
- **Reopening an action in edit now repopulates the form.** The Action edit
  modal synced its fields off a `prevDetails !== details` guard that never fired
  when the action-details query was already cached (i.e. reopening an action),
  leaving every field blank. It now keys the one-time populate on a stable
  open/mode/action/loaded signature, so a cached action fills the form
  immediately and a later background refetch no longer clobbers in-progress edits.
- **Actions can no longer be saved without a subject and body.** The Action
  form's required-field check now treats the notification subject and body (the
  per-language translation content) as mandatory for every notification job,
  alongside the existing recipient check, so Save stays disabled until they are
  filled.

### Removed
- **Duplicate HeroUI-named style folder.** Deleted
  the `heroui/` folder of the Mantine styles (13 renderers + a local
  `intentColor.ts`). The frontend renders Mantine only; those styles (`dialog`,
  `popover`, `menu`, `menu-item`, `toast`, `skeleton`, `skeleton-group`,
  `spinner`, `tag`, `tag-group`, `search-field`, `input-group`, `input-otp`) are
  plain Mantine renderers under `mantine/`, and intent→color mapping now comes
  solely from the shared `mapIntentToMantine` (`@selfhelp/shared`) instead of the
  removed local duplicate.
- Dead code: the unreachable 401 branch in the Refine auth `onError`, the unused
  `endpointKey` API argument, the stale `registered.ts` reference in the
  plugins-sync CI check, and two unused section-sibling mutation hooks
  (`useCreateSiblingAbove/BelowMutation`) that duplicated the create-section flow
  and invalidated keys no reader subscribed to (the add-sibling UI uses the
  Add-Section modal, not these hooks).

### Security
- **Patched five dependency vulnerabilities flagged by Dependabot.** Upgraded
  `dompurify` to 3.4.11 (fixes the `IN_PLACE` DOM-clobbering XSS bypass plus five
  other alerts) and forced patched versions of the transitive `qs` (6.15.2),
  `js-yaml` (4.2.0), `form-data` (4.0.6), and `tsx`'s `esbuild` (0.28.1) through
  npm `overrides`. Vite's own `esbuild` (0.25.12) is outside the advisory range
  and left untouched. `npm audit` now reports 0 vulnerabilities.
- **Removed deprecated/unsupported transitive dependencies.** Consolidated every
  `glob` (was `7.2.3` + `10.5.0`, both flagged as unsupported) onto the latest
  `13.0.6` via an npm `override`, which also drops the deprecated, memory-leaking
  `inflight@1.0.6` (only pulled in by the old `glob@7`). A clean `npm install` no
  longer prints deprecation warnings.

## v0.1.20 — 2026-06-17

### Fixed
- **Installing a plugin no longer bounces you to the login page.** The
  v0.1.19 fix covered the Refine `check()`, but two other layers still read a
  brief backend restart (while the manager applies a plugin / system
  operation) as "logged out": the server-side admin guard (`/auth/user-data`
  returning a transient 5xx / network error made it `redirect('/login')`,
  which the plugin SSE hook triggered via `router.refresh()`), and the client
  `AdminShell` (which redirected on any `isAuthenticated === false`). Both now
  distinguish a transient outage (`unreachable`) from a genuine `401`: the SSR
  guard fails open and renders the shell, and the admin shell stays put while
  the transient-aware `user-data` retry rides out the restart. Your session
  cookies were always intact — now the UI knows it, so a plugin install no
  longer makes you think you have to sign in again.

## v0.1.19 — 2026-06-17

### Fixed
- **No more forced logout when the backend restarts.** Applying a plugin or
  system operation restarts the instance's Symfony services for a few seconds,
  during which `/api/auth/user-data` answers with a transient network error or
  5xx. The Refine auth `check()` read that as "not authenticated" and bounced
  the operator to `/auth/login` mid-operation. It now distinguishes a transient
  backend outage (session kept — the BFF already preserves the httpOnly cookies
  and answers an in-flight refresh with `503 logged_in:true`) from a genuine
  `401 logged_in:false` expiry, so a restart is ridden out in place and only a
  real session expiry signs you out.

## v0.1.18 — 2026-06-16

### Added
- **Styled system error pages.** The 404 (`notFound`), 403 (`noAccess` /
  no-access-guest) and generic "missing" pages now render through dedicated
  CMS-driven styles (`NotFoundStyle`, `NoAccessStyle`, `MissingStyle`) instead
  of bare/hardcoded screens, with a configurable title, message and action
  button, an optional login link, an optional icon, and Mantine
  color/radius/shadow/variant presentation. The `/auth/*` static fallbacks and
  the global `NotFoundClient` were rewired onto the new styles, and the styles
  are covered by component tests.
- **`refContainer` style.** A new transparent, structural style that renders
  its referenced children inline with no wrapper, so a single section subtree
  can be reused across multiple pages.
- **`showUserInput` style.** Renders a form's collected entries as a Mantine
  table with optional sorting, search, pagination, an info line, CSV export and
  per-row delete (behind a confirmation modal). Columns can be remapped via
  `fields_map`, a leading date or `#` column is shown, and the per-row trash
  icon only appears for rows the backend marks as deletable (`_can_delete`).

### Changed
- **Deleting a section now permanently destroys it everywhere, independent of
  any page.** `deleteSection` calls the new `DELETE /admin/sections/{id}`
  endpoint (no page id) and invalidates the page-sections, ref-container and
  unused-section caches; the section inspector first lists which pages a section
  belongs to (via the new `useSectionPages` hook) so you can see the impact, and
  the page-sections panel gained a manual refresh button.
- **Publishing warns about shared refContainers.** The publish-version modal now
  lists other already-published pages that share a `refContainer` being
  published — resolved through the new batch `GET /admin/sections/pages?ids[]=`
  endpoint with support for multiple section ids — so you don't unknowingly
  alter other live pages.
- **System page URLs are kebab-case.** Reset-password moved from `/reset` to
  `/reset-password` and the underscore→hyphen alias map was dropped now that CMS
  keywords match URL segments directly.
- **Notification / email action editor** shows localized placeholder hints
  (`{{user_name}}`, `{{user_email}}`, `{{user_code}}`, `{{id_users}}`) inside the
  empty subject/body fields, demonstrating the placeholders the backend expands
  at send time. The hints are display-only and disappear as soon as you type.
- **`showUserInput` types come from `@selfhelp/shared`.** `IShowUserInputStyle`
  and `IShowUserInputEntry` are now imported from the shared package and the
  local duplicate definitions were deleted, matching the error-style imports and
  removing the drift risk of two diverging copies of the same contract.

### Fixed
- The select field placeholder now renders correctly.
- The publishing panel reads correctly in dark mode (inline styles replace the
  theme-blind ones).
- Page content authored as HTML is sanitized and rendered as HTML instead of
  showing escaped markup.

### Removed
- **The orphaned client-side `forceDeleteSection` stack.** The
  `ADMIN_SECTIONS_FORCE_DELETE` endpoint entry, the `forceDeleteSection` API
  client method, the `useForceDeleteSectionMutation` hook and the
  never-rendered `ForceDeleteSectionModal` were deleted. They targeted a backend
  `/sections/{id}/force-delete` route that no longer exists (it returned 404);
  permanently destroying a section now goes solely through the new
  `DELETE /admin/sections/{id}` endpoint.

## v0.1.17 — 2026-06-16

### Added
- **The System Maintenance page now tells you at a glance whether an update is
  available and what the newest version is.** Previously the page showed the
  current versions and a manual target-version picker, but never answered the
  first question an operator asks — "am I behind, and what is the latest I can
  move to?". A new **Updates** panel summarizes core and frontend separately,
  showing the current version, the newest installable version published in the
  official registry, and an **Update available** / **Up to date** badge. When a
  newer version exists, a one-click **Use latest** button seeds the target-version
  picker with it and runs the compatibility preflight, so the (still
  preflight-gated) request is one step away. The newest version ignores blocked
  releases, never claims an update when the current version is unknown, and
  degrades to "Could not check" when the registry is unreachable. Backed by a new
  tested `version.utils` comparator and `SystemMaintenancePage` tests.

## v0.1.16 — 2026-06-16

### Changed
- **The System Maintenance update view now shows the planned steps up front and
  ticks them live.** While an update ran, the SelfHelp Manager only wrote back
  its detailed per-step report at the very end, so the page showed just a status
  badge and a progress bar mid-update and then revealed every step at once when
  it finished ("after the end we see all the actions, but not while they're
  happening"). The active-operation panel now renders a planned checklist
  derived from the update kind — core (resolve → backup → pull → recreate →
  migrate → health) or frontend-only (resolve → pull → recreate → health) — and
  advances it from the live lifecycle status over the existing `system-update`
  SSE stream, mirroring the SelfHelp Manager's own console. Once the manager
  reports its detailed steps, those (with per-step detail) take over. Covered by
  `SystemMaintenancePage` tests for the in-flight plan, the frontend-only plan,
  and the detailed-steps takeover.

## v0.1.15 — 2026-06-16

### Fixed
- **The maintenance message renders its formatting instead of showing raw
  `<p>` tags.** The system maintenance alert is authored as HTML (the
  operator's note, surfaced through `{{system.maintenance_message}}`), but the
  alert style printed it as plain text, so visitors saw literal `<p>…</p>`
  markup during an outage. The alert content is now sanitized and parsed to
  safe HTML (`sanitizeHtmlForParsing` + `html-react-parser`), so paragraphs,
  line breaks and basic formatting render while scripts and event-handler
  attributes are stripped. Covered by an `AlertStyle` test (plain text,
  formatted HTML, and an XSS payload that must be dropped).

## v0.1.14 — 2026-06-16

### Fixed
- **You are no longer logged out when an instance restarts.** A plugin
  install / uninstall / update or a system update restarts the backend, which
  made a burst of API calls all `401` at once. Each one POSTed the *same*
  single-use refresh token: the first rotated it, every other call then sent a
  now-consumed token, got classified as a dead session, and the BFF/edge wiped
  a perfectly good login — so you were bounced to the sign-in page and had to
  log back in to see the result. Refreshes are now **coalesced server-side**
  (one upstream `/auth/refresh-token` per token, with a brief result replay for
  the concurrent burst), so the restart no longer kills the session.
- **Plugin info refreshes itself after install / uninstall — no manual reload.**
  The plugin list and detail used to need a full page refresh to show the new
  state once a background operation finished; the views now reconcile from the
  event stream (and on stream re-connect) so the installed/removed result
  appears on its own.

### Changed
- **Live updates are event-driven; polling is only a disconnected fallback.**
  Plugin-operation and system-update views no longer poll on a fixed timer.
  They refresh from the authenticated Mercure/SSE stream and fall back to a
  short poll **only** while the stream is disconnected **and** an operation is
  in flight, stopping on reconnect. On reconnect the views invalidate once to
  pick up anything missed while the stream was down. (New `auth-sse-status` and
  `plugin-sse-status` connection stores.)
- **Reads ride out a backend restart instead of erroring.** System and
  plugin-admin read queries (and safe BFF reads) now retry transient `5xx` /
  network failures with backoff during the manager's restart window — a genuine
  `4xx` still fails fast and a `401` still means "signed out".

### Added
- **Step tracking for plugin operations.** Install / update / uninstall now show
  a step checklist (queued → running → propagate → done, or the failure step)
  driven by the live operation, with the action button staying disabled and
  showing the current step for the whole background run (survives a reload
  mid-operation, can't be double-fired).
- **Step tracking for system updates.** The System Maintenance page shows the
  update progressing through its phases live over SSE — requested → claimed →
  backing up → updating → migrating → health-check → done — instead of a bare
  spinner, and repaints the moment the manager advances it.

### Fixed (UI)
- **Status pills are no longer clipped.** A global Mantine `Badge` theme override
  lets every pill render its full label (no mid-word truncation) across the CMS
  tables.

## v0.1.13 — 2026-06-15

### Fixed
- **Every cookie is now namespaced per instance — no more cross-instance bleed.**
  v0.1.12 isolated only the httpOnly session cookies; the browser-readable ones
  (`sh_csrf`, `sh_lang`, `sh_accept_locale`, `sh_color_scheme`, `sh_preview`,
  `sh_impersonate_target_email`) were still shared across instances on the same
  host, so language, theme and preview state could leak between
  `localhost:9111` and `localhost:9100`. All cookies now carry the
  `…_<SELFHELP_INSTANCE_ID>` suffix. The server reads the id from its env; the
  browser reads it back from `<html data-sh-instance>` (mirrored by the root
  layout), so the SET name always matches the READ name on both sides. A plain
  dev checkout (no instance id) keeps the historical names.
- **Plugin install shows real, sticky progress.** The **Install** button used to
  pop back to a clickable "Install" the moment the request was *queued* (and a
  background poll could reset it), so it looked installable again while the worker
  was still running. The button is now driven by the backend operation: it stays
  disabled and shows the live step (**Installing… / Updating…**) for the whole
  background run, survives a page reload mid-install, and can't be triggered twice.

### Changed
- **System update buttons reflect the whole operation.** "Request update / Request
  frontend update" now stay in their loading state for the entire in-flight update
  (not just the brief request), matching the plugin install button — so an update
  in progress is obvious and the buttons can't be re-fired mid-operation.

## v0.1.12 — 2026-06-15

### Fixed
- **Logging into / updating one instance no longer logs you out of the others.**
  When several instances run on the same host separated only by port
  (`localhost:9111`, `localhost:9100`, …) the browser shared ONE cookie jar
  (cookies are scoped by host, not port), so the httpOnly `sh_auth` / `sh_refresh`
  session cookies collided: a token minted by one instance was rejected by the
  next, whose silent refresh then wiped the shared cookie and bounced every
  instance to the login screen. The session cookies (`sh_auth`, `sh_refresh`,
  `sh_impersonate`) are now namespaced per instance (`…_<SELFHELP_INSTANCE_ID>`),
  so each instance keeps its own session and a restart/update of one no longer
  disturbs the others. The double-submit CSRF cookie stays shared (harmless).
  After upgrading, each instance asks for a single fresh login as the old shared
  cookie is retired.

## v0.1.11 — 2026-06-15

### Added
- **Maintenance page.** While the instance is in maintenance the backend returns
  a clean `503` for normal page traffic; the slug route now detects that and
  renders the seeded, styled `maintenance` CMS page — including the operator's
  live note via `{{system.maintenance_message}}` — instead of the 404 page. A
  self-contained `MaintenanceClient` fallback (the maintenance counterpart of the
  404 page) is shown when the seeded page is missing or unreachable, so visitors
  always get a styled "we'll be right back" screen rather than a raw error.

### Changed
- **Adaptive plugin-operation status tracking.** The admin plugin manager now
  polls quickly (every 2s) only while an install / uninstall / disable / purge
  operation is actually in flight, and stops once every operation reaches a
  terminal state — so progress stays live during an action without relying solely
  on Mercure, and there is no constant background polling when idle. The
  operations query drives the plugin list, detail, and available-plugins views,
  and uninstall / purge now invalidate the operations cache so fast polling
  engages immediately when an action is triggered.

## v0.1.10 — 2026-06-15

### Fixed
- **The System Maintenance page locks both update requests while one runs.**
  While an update operation (core OR frontend) is in flight, the "Request update"
  and "Request frontend update" buttons are now disabled and a notice explains
  why — so an admin can no longer fire a second, conflicting update (for example
  a frontend swap mid core update) and corrupt the instance. The buttons
  re-enable when the operation reaches a terminal state.

## v0.1.9 — 2026-06-15

### Fixed
- **A backend restart no longer logs the operator out.** Installing or updating
  a plugin briefly restarts the backend; during that window a silent-refresh
  attempt that could not reach the backend (a network error or a `502`/`503`
  while it restarts) was treated the same as a *rejected* refresh token, so the
  BFF/edge cleared the session cookies and bounced the admin to the login page.
  Silent refresh now distinguishes **unreachable** (transient — keep the
  session and let the client retry) from **invalid** (the backend reached a
  verdict and rejected the token — the only case that logs you out). The
  catch-all proxy returns `503` (with the cookies intact) instead of a
  session-killing `401` when the backend is briefly unavailable.

## v0.1.8 — 2026-06-15

### Added
- **Frontend-only updates from the CMS.** The System Maintenance page gains an
  "Update frontend only" section: an admin can pick a registry-published
  frontend version (newest first, with manual entry as an offline fallback), run
  a lightweight compatibility preflight, and request a frontend-only update for
  the current instance. Because the frontend ships independently of the core, an
  instance already on the newest core can still move to a newer compatible
  frontend. The swap is stateless — no destructive-migration warning, no backup
  prompt, no typed confirmation — and, like every update request, the browser
  never sends an `instance_id` and needs `admin.system.update` to submit. The
  SelfHelp Manager re-resolves the signed frontend release and performs the
  authoritative compatibility check before swapping only the frontend container.

## v0.1.7 — 2026-06-15

### Fixed
- **Public pages no longer 500 with `Cannot find module 'jsdom-<hash>'`.**
  Server-side HTML sanitization (`isomorphic-dompurify`, which lazily loads
  `jsdom`) crashed every server-rendered page that sanitizes content — the
  public `[[...slug]]` route and admin styles — in the production image. Next
  16's Turbopack build externalizes those packages under a content-hashed
  specifier resolved via a symlink in `.next/node_modules`, but that symlink
  pointed one directory level too high once the standalone `build/` wrapper is
  flattened into the image, leaving it dangling. The packages are now declared
  as `serverExternalPackages` and the Docker build re-points the hashed
  external symlinks at the real packages it already ships, so sanitization
  resolves at runtime. (vercel/next.js#89037, #88844)
- **No more "logged out every few minutes" on production instances.** The
  admin auth guard re-validates by parsing `/api/auth/user-data` (a ~2 KB
  permission payload, above the proxy compression threshold). Before the
  v0.1.6 BFF encoding fix that response could arrive zstd-garbled, so the JSON
  parse threw, the guard treated it as "not authenticated", and the admin was
  bounced to the login page on the next focus/navigation — roughly every few
  minutes of active use even though the JWT was still valid for an hour. With
  the proxy encoding fix the payload now parses cleanly and the session lasts
  its full TTL.

## v0.1.6 — 2026-06-12

### Fixed
- **Creates no longer "succeed silently then 409" behind the BFF.** The
  catch-all proxy forwarded the browser's `Accept-Encoding` (Chrome includes
  `zstd`) to Symfony, whose web server compressed large responses with
  zstd — a coding Node's fetch does not decode. Successful create/update
  responses above the compression threshold reached the browser as binary
  garbage: the entity (user, page, …) WAS created server-side, but the UI
  showed no success, and retrying surfaced `409 already exists`. The proxy
  now lets Node negotiate codings it can decode and stops relaying
  `Content-Encoding` for bodies it already decoded.
- **Plugin runtime shims now work in the production image.** The
  `/api/plugins/runtime-shim/<specifier>` route enumerated module exports
  with a live `import()`, which the Next standalone image cannot satisfy
  (its pruned `node_modules` lacks `@selfhelp/shared`, `@mantine/*`, and
  `@tanstack/react-query`), so every plugin failed to load with a 500 on
  managed installs. The Docker build now emits a build-time export
  manifest (`runtime-shim-exports.json`) next to `server.js`, and the
  route serves shims from it, falling back to live import only in dev.
- **Mutations are no longer auto-retried** (`retry: 0` in the React Query
  defaults). A failed create (timeout, transient 5xx, deadlock) was silently
  re-POSTed after 1s; when the first attempt had already committed
  server-side, the retry surfaced as a confusing `409 Conflict`
  ("User/Page already exists") even though the user only clicked once.
  Errors now surface immediately and retrying stays an explicit user action.

---

## v0.1.5 — 2026-06-12

### Added
- **Manager-loop status on the System page**: the update status now renders
  the backend's `manager` block — a warning when a requested update sits
  unclaimed (the SelfHelp Manager is not picking it up), an explanation when
  no manager token is configured, and the `manager_loop` health component.
  All operator command snippets are wrapper-aware (`./shm.ps1` / `./shm.sh`).

### Changed
- **System/update types now come from `@selfhelp/shared@1.6.0`**: the
  in-tree mirror (`system.types.ts`) is deleted —
  it only existed while the published shared package predated the system
  contracts. `ISystemVersion`, `IUpdatePreflight`, `IUpdateStatus`,
  `IUpdateStatusManager`, … are imported from the shared bridge
  (`src/shared`), so the cross-repo contract has a single definition.

### Removed
- The hardcoded `v3.1.2` badge in the admin navbar (the real version is
  reported on the System page).

---

## v0.1.4 — 2026-06-10

### Added
- **Automatic registry release candidate**: tagging the frontend now sends the
  new version + built image digest to the unified registry's
  `auto-core-release` workflow, which checks compatibility against the latest
  published core and stages the signed frontend release as a reviewed PR
  (human merge still required before anything becomes installable).
- **`release-manifest.json`**: the single in-repo source for the supported
  core range (`supports.core`) and `requiredApiVersion` — read both by the
  release descriptor step and by the registry resolver at the released tag.

### Changed
- `release/frontend-release.template.json` now carries channel/build metadata
  only; the compatibility ranges moved to `release-manifest.json`.

## v0.1.3 — 2026-06-10

### Fixed
- **`frontend-release` tag pipeline no longer dies at the SARIF upload**: the
  workflow was missing the `security-events: write` permission, so
  `github/codeql-action/upload-sarif` failed with "Resource not accessible by
  integration" and killed the whole release after the image was already
  pushed (this is what broke the `v0.1.2` release — its image exists on GHCR
  but it has no GitHub Release/descriptor). The upload also moved to
  `upload-sarif@v4` (v3 is deprecated December 2026) and is now
  `continue-on-error` so an advisory code-scanning hiccup can never block a
  tagged release again.

### Changed
- `@selfhelp/shared` dependency raised to `^1.5.0` (deployment-kind + update
  releases contracts). This ships the dependency bump tagged as `v0.1.2`,
  whose release pipeline never completed.

## v0.1.1 — 2026-06-10

Version numbering note: the changelog jumps from `v0.0.6` to `v0.1.1` to align
with the `package.json` version line (already `0.1.0` for the platform 0.1.0
release), which the System Maintenance screen now self-reports.

### Added
- **Registry-fed update picker**: the System Maintenance "Target version" field
  is now an autocomplete fed by `GET /admin/system/update/releases` (core
  versions published in the official registry, newest first, current version
  excluded). When the registry is unreachable the field degrades to manual
  version entry — the flow never blocks.
- **Deployment kind row** on the System Maintenance screen: shows whether the
  backend runs as a managed **Docker image** or a **source checkout** (dev /
  composer setup), from the new `deployment` field in
  `GET /admin/system/version`.

### Changed
- When the backend reports `frontend_version: unknown` (no
  `SELFHELP_FRONTEND_VERSION` set — typical for dev), the screen now shows the
  frontend's own build-time package version labelled "self-reported" instead of
  the bare `unknown`.

---

## v0.0.6 — 2026-06-08

### Added
- **System Maintenance admin screen** (`/admin/system`): view this instance's
  SelfHelp / backend / frontend / plugin-API / DB-migration versions and
  installed-plugin compatibility, and see aggregated system health.
- **Connected update flow**: run an update compatibility preflight for a target
  version and request a signed update for this instance (the SelfHelp Manager
  performs the Docker work). A blocked preflight disables the request; a
  destructive database migration requires an explicit risk acknowledgement plus a
  typed confirmation. Live operation status with a progress bar and per-step
  detail.
- **Maintenance mode** toggle and a read-only **safe mode** indicator, with
  on-screen `sh-manager` guidance for server-side backups and support bundles.
- The screen honours the `admin.system.read`, `admin.system.update`, and
  `admin.system.maintenance` permissions; the browser never sends an instance id
  (the backend derives it), and env-forced maintenance is shown read-only.

See [docs/developer/system-maintenance-admin.md](docs/developer/system-maintenance-admin.md).

---

## v0.0.5 — 2026-05-28

### Fixed
- `isDevelopmentRuntimeUrl()` no longer flags same-origin plugin
  runtime URLs as development installs. The previous check only
  inspected `protocol === 'http:'` and a localhost hostname, so a
  regular registry / archive / connected install whose
  `frontendRuntimeUrl` was a relative path like
  `/plugin-artifacts/<id>-<ver>/plugin.esm.js` resolved against
  `window.location.href` to `http://localhost:3000/plugin-artifacts/…`
  on any localhost dev host — which matched the localhost hostname
  rule and tripped every downstream dev branch (`openDevelopmentReloadSources`
  opened a 404 SSE connection to
  `/plugin-artifacts/<id>-<ver>/__selfhelp_plugin_reload`,
  `resolvePluginAssetUrl()` enabled the legacy `dist/` rewrite path,
  the registerOne error hint told the user to start a dev runtime
  server that does not exist). The fix adds an origin equality
  check: when the resolved URL's origin matches
  `window.location.origin`, the runtime is served by the host
  itself and is treated as a regular install. Only cross-origin
  localhost URLs (i.e. an actual external Vite dev server on a
  different port like `http://localhost:5174/...`) are now
  recognised as development runtimes.

- `cacheBustUrl()` no longer absolutizes pure-relative plugin asset
  URLs against `window.location.href`. The previous implementation
  ran `new URL(rawUrl, window.location.href)` for every input, which
  converts `dist/plugin.css` (an archive-relative URL some plugin
  manifests still carry on the dev fast-path) into
  `http://localhost:3000/admin/plugins-host/<id>/dist/plugin.css` and
  short-circuits the downstream `resolvePluginAssetUrl()` check
  (which only resolves URLs that are still relative). Pure relative
  URLs are now preserved as relative, with the `_shDevReload` token
  appended via `URLSearchParams` so that `resolvePluginAssetUrl()`
  can subsequently anchor them against the plugin's runtime URL.
  Absolute (`http://…`) and host-relative (`/plugin-artifacts/…`)
  URLs continue to be parsed through `new URL()` as before. This
  fixes the dev-mode live-reload symptom where the stylesheet
  `<link>` 404s on every reboot, leaving the page apparently
  un-updated until a hard reload — provided the user is still
  running a plugin install whose manifest leaks a relative
  `dist/plugin.css` (the matching backend fix in `v8.0.0`
  `PluginInstaller` / `PluginUpdater` removes the leak at the
  source; this client-side fix is defence-in-depth for legacy DB
  rows persisted before the backend fix shipped).

## v0.0.4 — 2026-05-28

### Added
- `PluginRuntime` now emits two new `logger.debug` events on the
  development hot-reload path:
  - `Plugin development reload stream open` when an EventSource
    successfully connects to the plugin dev runtime's
    `__selfhelp_plugin_reload` endpoint, and
  - `Plugin development reload event received` whenever an SSE
    `reload` event arrives (including the payload data).

  Both are silent in production (logger defaults to `info`+); flip
  the host logger to `debug` to watch the SSE → re-import chain
  end-to-end in the browser console. The plugin-side
  `dev-runtime.mjs` already logs SSE client connect / reload
  broadcast unconditionally, so combining the two gives a full
  edit-to-reload trace without bisecting either codebase.

## v0.0.3 — 2026-05-28

### Changed
- Plugin runtime shim now consumes the canonical singleton contract
  from `@selfhelp/shared/plugin-sdk` instead of duplicating the list
  across three files. `runtime-globals.ts`, `runtime-globals.client.ts`,
  and the `/api/plugins/runtime-shim/[...moduleName]/route.ts`
  allowlist all read from `PLUGIN_RUNTIME_SHIM_SPECIFIERS` /
  `PLUGIN_RUNTIME_IMPORT_MAP` / `PLUGIN_RUNTIME_GLOBAL_KEY` exported
  by the shared package. Adding a new singleton is now a single edit
  to the shared list plus one matching `import * as` in
  `runtime-globals.client.ts`; TypeScript flags any drift at compile
  time.
- Bumped `@selfhelp/shared` peer dep from `^1.1.0` to `^1.2.0` to
  pick up the new runtime-shim contract export.

### Added
- Host now stashes and shims `@mantine/notifications` and
  `react/jsx-dev-runtime` so plugin dev-runtime servers (Vite
  middleware mode, which injects the JSX dev runtime automatically)
  can resolve them through the host instead of bundling a second
  Mantine or a second React copy. Fixes plugin dev live reload for
  plugins that consume notifications or run under a Vite dev server.

### Fixed
- Plugin manager API client now matches the backend route table. The
  previous routes (`/admin/plugins/install`, `/admin/plugins/{id}` for
  DELETE, `/admin/plugins/{id}/update`, …) returned 405/404 because
  the canonical routes are `POST /admin/plugins`,
  `POST /admin/plugins/{id}/uninstall`,
  `POST /admin/plugins/{id}/request-update`,
  `POST /admin/plugins/{id}/finalize-install`, and
  `POST /admin/plugins/{id}/finalize-update`. `api.config.ts`,
  `plugins.api.ts`, the React Query hooks, and the install/update
  callers have all been updated to use the canonical routes.
- `PluginsProvider` no longer calls `/cms-api/v1/plugins/manifest`
  directly from the browser (which 404s because Next.js doesn't
  route the upstream prefix client-side). The default `apiBaseUrl` is
  now `/api` so the call flows through the BFF proxy. SSR / server
  components can still pass an explicit `/cms-api/v1` override.

### Added
- Plugins page tabs (`Installed` / `Available` / `Sources`) are now
  persisted to the URL via `?tab=` so refresh / bookmark / share
  open on the selected tab. The default tab (`installed`) keeps the
  URL clean.
- Install plugin modal: Monaco JSON editor with inline validation
  replaces the plain JSON textarea, and a Mantine `Dropzone` plus a
  **Choose file…** button accept a drag-and-dropped or picked
  `plugin.json`. The loaded manifest is auto-formatted into the
  editor so reviewers can scan it before submitting.
- Add/Edit source modal: every field now has a descriptive helper
  text, plus an inline alert explaining that auth fields are only
  needed for private registries and that the token value is never
  stored in the database (only the env-var name is). Modal height
  bumped so the Name field is visible without scrolling.
- `@mantine/dropzone/styles.css` registered globally in `layout.tsx`
  so the new Dropzone renders correctly out of the box.

### Changed
- Install plugin, Purge plugin, and Add/Edit source modals now use the
  shared `ModalWrapper` from
  `src/app/components/shared/common/CustomModal/CustomModal.tsx` per
  the new modal rule in `AGENTS.md`. No more raw `Mantine.Modal` for
  these flows; standard header/footer/actions are consistent across
  the plugin admin.
- `IAdminPluginSource` gains `isSystem`, `trustLevel`, and
  `lastSyncedAt` fields, and the kind enum now mirrors the backend
  (`public-registry`, `private-registry`, `git`, `local`).
- The Sources panel marks host-managed rows with a lock icon, disables
  the delete button, and only allows toggling `Enabled` on system
  sources. The default `humdek-public` registry pointing to
  https://humdek-unibe-ch.github.io/sh2-plugin-registry/ ships with
  every install and is rendered exactly this way.

### Added
- New **Available** tab on `Admin → Plugins` (`PluginsPage` + new
  `AvailablePluginsPanel`). Lists every plugin advertised by the
  enabled `PluginSource`s and exposes a one-click **Install** button
  that runs the staged-install + finalize-install + enable flow with
  one tap. No additional restart or rebuild needed on the host —
  Symfony picks up the new bundle on the next request and Next.js
  HMR picks up the npm package on the next render.
- New API client helpers + React Query hook: `AdminPluginApi.listAvailable()`,
  `useAdminPluginsAvailable()`. Bound to the new
  `/cms-api/v1/admin/plugins/available` backend endpoint and the
  existing `admin.plugins.manage` permission.
- Two new BFF routes for the user impersonation feature:
  `POST /api/admin/users/[userId]/impersonate` (start) and
  `POST /api/admin/users/stop-impersonate` (stop). Both routes match the
  existing `sh_auth` / `sh_refresh` pattern: the impersonation JWT is
  stripped from the upstream JSON envelope and stored in an **httpOnly**
  cookie (`sh_impersonate`); the matching non-secret hint cookie
  (`sh_impersonate_target_email`) is the only thing JavaScript can read
  about the session. Stop blacklists the JWT upstream and clears both
  cookies regardless of upstream outcome so the admin is never trapped.
- Reactive impersonation store at `src/app/store/impersonation.store.ts`
  (Zustand). Boots once via `bootImpersonationStore()` and reads from
  three independent push channels — direct mutation calls
  (`setActive`/`clear`), Mercure `impersonation-status` events on the
  per-user topic, and a local `setTimeout(expires_in)` safety-net — so
  the banner is always consistent without polling.
- `useAclEventStream` now also handles `impersonation-status` events
  pushed over the same Mercure SSE connection: clicking **Stop** in
  one tab clears the banner in every other tab and on every other
  device of the same user within milliseconds. Wire contract is
  documented in `ssr-bff-architecture.md` and at the
  top of `useAclEventStream.ts`.
- `useStopImpersonate` mutation hook (in `src/hooks/useUsers.ts`) that
  the impersonation banner now uses for the **Stop** button. The hook
  hits the new BFF route, refreshes the store, and reloads the page
  so the React tree rebuilds against the original admin's session.

### Changed
- The impersonation banner is now mounted **once at the root client
  boundary** (`ClientProviders`) instead of inside the admin shell or
  the website footer. The banner self-hides outside an active session,
  so the cost is one Zustand subscription per page; the upside is that
  it renders on the public website too — exactly where impersonation
  is most useful (debugging user-facing bugs without admin chrome
  hiding the page). Previously it was either invisible on the public
  pages (after the recent cleanup) or duplicated when both
  `AdminShell` and `WebsiteFooter` mounted it.
- `src/app/api/_lib/proxy.ts` impersonation handling rewritten:
  - New helpers `setImpersonationCookies`, `clearImpersonationCookies`,
    and `stripImpersonationFromBody` keep cookie/JSON handling in one
    place.
  - The catch-all proxy now picks the upstream `Authorization` header
    via `pickUpstreamToken`, which **deliberately ignores the
    impersonation cookie for `/auth/*` routes** so logout, refresh and
    user-data always run as the original admin (regression fix: the
    silent-refresh loop used to refresh the wrong user's session
    while impersonating).
- `useAuth` no longer mints its own non-reactive `useMemo` for
  `isImpersonating` and no longer runs a 10-second per-component
  interval. It subscribes to the new Zustand store, so every banner
  in the UI updates instantly when the cookie is set or cleared.
- The 5-second `setInterval` poll inside `impersonation.store.ts` is
  gone. The store now relies on the Mercure SSE push for cross-tab
  stop events, on the local `setTimeout(expires_in)` for TTL expiry,
  and on `visibilitychange` only for the cookie re-hydration after
  sleep — strictly event-driven and free of timer churn.
- **SSR + BFF now follow a single effective-identity rule for
  impersonation.** Both `src/app/_lib/server-fetch.ts::authHeaders` and
  `src/app/api/_lib/proxy.ts::pickUpstreamToken` use the impersonation
  cookie for every upstream call except a small admin-session-lifecycle
  list (`/auth/login`, `/auth/logout`, `/auth/refresh-token`,
  `/auth/two-factor-*`, `/auth/set-language`). `/auth/user-data` and
  `/auth/events` now follow impersonation, so the impersonated session's
  identity, ACL and Mercure topics all reflect the *target user* —
  before this fix, SSR rendered as the admin and the client refetched
  as the target, producing a Frankenstein UI on the first paint of
  every public page during an impersonation session.
- The lookups endpoint moved from `/admin/lookups` to `/lookups` and
  the matching constant was renamed `ADMIN_LOOKUPS` →
  `SYSTEM_LOOKUPS` in `src/config/api.config.ts`. The SSR helper
  `getAdminLookupsSSR` was renamed `getSystemLookupsSSR` and its
  single caller (`src/app/admin/layout.tsx`) updated. No
  user-visible change — the data, response schema and React Query
  key are unchanged — but the URL no longer claims to be admin-only,
  which matches the actual access policy and unblocks impersonation
  on any page that uses `ProfileStyle`.

### Fixed
- **Critical security regression.** The impersonation JWT used to be
  written from the browser via `document.cookie`, which made it readable
  by any JavaScript on the page (XSS-vulnerable). The JWT now lives in
  an httpOnly cookie set by the new BFF route — JS cannot read or write
  it. The non-secret hint cookie (just the target email) is the only
  thing the React layer ever sees.
- The dead `X-Impersonation-Token` header that the axios interceptor
  attached to every request was removed — Symfony never read it and it
  inflated network logs.
- `console.warn(hasAdminAccess)` shipped in `AdminShellWrapper` was
  removed (debug noise on every admin render).
- "You don't have permission to view users" apostrophe restored in
  `UsersPage.tsx`.
- Removed leftover commented import in `AuthButton.tsx`.

### Removed
- `IMPERSONATE_COOKIE_MAX_AGE` constant (we now use the server-supplied
  `expires_in` so cookie lifetime always matches the JWT lifetime).
- `stopImpersonation` helper in `useAuth` — replaced by the
  `useStopImpersonate` mutation, which actually invalidates the JWT
  upstream instead of just deleting cookies client-side.

---
## Unreleased — 2026-05

### Added
- `simple-grid` and `grid-column` now accept their responsive Mantine v9
  shapes natively — `mantine_cols` and `mantine_grid_span` parse a
  stringified JSON object such as `{"base":1,"sm":2,"lg":3}` /
  `{"base":12,"md":4}` and pass it straight to `<SimpleGrid cols={…} />`
  / `<Grid.Col span={…} />`. The legacy CSV format
  (`xs:1,sm:2,md:3,lg:4`) and the plain integer string still work; bad
  input falls back to one column / `auto` so pages never crash.
- `global_fields.css_mobile` is finally honoured by the web renderer.
  `getCssClass` (`BasicStyle.tsx`) auto-prefixes every utility token in
  `css_mobile` with `max-md:` and appends them after the regular `css`
  classes, so the mobile values win below the `md` breakpoint while
  remaining a portable, platform-agnostic field for the planned native
  (react-expo) renderer.
- `docs/AI Prompts/README.md` documents the prompt-flow, multi-target
  rendering rules, mobile-first guardrails and how the responsive grid
  parsers behave — the canonical onboarding doc for anyone editing the
  generated examples or the backend prompt template.

### Changed
- All curated AI prompt example JSONs in
  `docs/AI Prompts/generated examples/` were rewritten to the
  mobile-first guardrails: responsive `mantine_cols` objects, `min-w-0`
  / `overflow-hidden` / `break-words` on cards in grids, responsive
  paddings (`p-4 sm:p-6 lg:p-8`) and display text (`text-3xl sm:text-4xl
  lg:text-5xl`), removal of `hover:-translate-y-*` (workspace rule), and
  `mantine_carousel_slide_size` switched from `100` (px, scroll trap) to
  `100%` so carousels fit the viewport on phones.
- The CMS editor's **Mobile CSS** picker (`css_mobile` field) is now
  filtered through the curated `@selfhelp/shared/cms-classes` allow-list
  so editors only see classes the planned native renderer can compile.
  The **Custom CSS** picker (`css` field) keeps the full Tailwind set.

### Fixed
- Importing the showcase JSON failed with HTTP 422 because two field
  names did not match the backend schema. `mantine_wrap` on `group` is
  rewritten to `mantine_group_wrap` (`'wrap'` → `'1'`, `'nowrap'` →
  `'0'`) and `mantine_spacing` on `simple-grid` is removed (only
  `mantine_vertical_spacing` is registered). A new idempotent script,
  `fix-ai-examples.mjs`, patches both patterns across every
  curated example.

## v0.1.0 — 2026-04

Major refactor: server-rendered public pages, httpOnly-cookie auth via a
Next.js Backend-For-Frontend proxy, and a clean tiered cache policy in
TanStack Query.

### Added
- GDPR-compliant `/privacy` notice is now a CMS-managed page (seeded by
  Symfony migration `Version20260425090000` on the backend), translatable
  in en-GB and de-CH out of the box. The page is marked `is_system = 1`
  so admins can extend / edit / translate it but never delete it; the
  static Next.js `/privacy` route was removed and the slug catch-all
  renders the CMS page like any other public page. The hardcoded footer
  link was also removed — the privacy link is now driven by
  `pages.footer_position` like impressum / agb / disclaimer, so all
  footer links share a single source of truth. Migration
  `Version20260425100100` follows up with a non-destructive cosmetic
  polish (Tailwind utility classes via the `css` field) so the page
  reads as a real GDPR notice rather than a wall of unspaced text.
- Every other system page now ships pre-populated from the CMS, courtesy
  of migration `Version20260425100000`: `login`, `two-factor-authentication`,
  `reset_password`, `validate` use their dedicated styled components
  (`login`, `twoFactorAuth`, `resetPassword`, `validate`); `profile` uses
  the `profile` style with translated labels for every section
  (account, name change, password reset, timezone, account deletion);
  `home`, `missing`, `no_access`, `no_access_guest`, `agb`, `impressum`,
  `disclaimer` use generic content components (`paper`, `theme-icon`,
  `title`, `text`, `button`, `list`, `list-item`, `card`, `alert`)
  arranged into a hero + body + CTA layout. All twelve pages are
  translated in en-GB and de-CH, marked `is_system = 1`, and editable
  end-to-end from the admin.
- Auth-critical fallback in the slug catch-all
  (`src/app/[[...slug]]/page.tsx`): when the CMS payload for `login` or
  `two-factor-authentication` is missing or empty, the request is
  redirected to the static React route (`/auth/login` /
  `/auth/two-factor-authentication`) instead of showing a 404 or empty
  page. The static routes are kept in the codebase as the runtime
  escape hatch — operators can never lock themselves out by deleting
  every section on the login screen or forgetting to apply the seeding
  migration.
- `SLUG_TO_KEYWORD` alias map in the slug catch-all so URLs that use
  kebab-case (`/no-access`, `/no-access-guest`, `/reset`) resolve to
  the canonical CMS keywords (`no_access`, `no_access_guest`,
  `reset_password`). The catch-all also special-cases the
  `/validate/[i:uid]/[a:token]` URL pattern that registration emails
  use, so account-activation links from existing campaigns keep
  working.
- Backend migration `Version20260425110000` publishes the auth and
  status pages by setting `is_open_access = 1`, marks
  `missing` / `no_access` / `no_access_guest` as `is_headless = 1`,
  deletes the content-less `profile-link` and `logout` page rows
  (they were navigation labels with no body), and writes Tailwind
  utility classes onto every system page's `sections.css` column so
  the rendered layout is centred, padded and visually grouped.
- Server Components render public pages (`src/app/[[...slug]]`), admin
  shell (`src/app/admin`), root layout and the seeded `/privacy` notice.
  Page title is final on first paint (no "SelfHelp V2" flicker).
- BFF: all Symfony calls go through `/api/*` on Next.js. Access & refresh
  tokens live in httpOnly `sh_auth` / `sh_refresh` cookies. Silent-refresh
  happens server-side on 401 and also preemptively in `src/proxy.ts`.
- CSRF double-submit: `sh_csrf` cookie + `X-CSRF-Token` header on unsafe
  methods. A `GET /api/csrf` endpoint is exposed for API-only clients
  (Postman, curl).
- Accept-Language-aware locale bootstrap via `sh_accept_locale` cookie;
  resolved against the live `/languages` list on the server — no hardcoded
  `locale → id` map anywhere.
- Hover-prefetch on navigation links (`usePagePrefetch`): moving the
  mouse over a menu item warms the next page's `page-by-keyword` cache.
- ACL-versioned navigation refresh: `useAclVersionWatcher` invalidates
  `frontend-pages` and `page-by-keyword` only when the backend rotates
  `user.acl_version`, instead of on every route change.
- Preview mode is cookie-backed and SSR-resolved via `PreviewModeProvider`;
  sidebar-collapsed state remains in the persisted Zustand UI store.
- `GET /cms-api/v1/pages/by-keyword/{keyword}` on the backend so the
  frontend never has to chain `nav → id → content`.
- Dark/light color-scheme bootstrap streamed via `useServerInsertedHTML`
  (`ColorSchemeInjector`) — no FOUC, no React 19 `<script>` warning.
- Language-aware 404 page (`src/app/not-found.tsx` + `NotFoundClient`).
- Page content payload now carries translated `title` and `description`
  per language (returned by `/pages/by-keyword/{keyword}` and by the nav
  list endpoint). `<title>` and `<meta name="description">` are populated
  from the payload directly; the nav list is used only as a safety net.
- Public website header is now a Server Component
  (`WebsiteHeader.tsx`). The menu items are fetched via
  `getMenuPagesSSR` and rendered into the SSR HTML, so the navigation
  appears at the same instant as the language selector / theme toggle /
  auth button — no more "menu builds in front of your eyes" flash.
  `WebsiteHeaderMenu` is a thin client wrapper that takes
  `initialMenuPages` and falls back to `useAppNavigation` once the
  client query is live.
- Real-time ACL push (Mercure): BFF route at `/api/auth/events` is now a
  thin Mercure-subscription proxy. It calls Symfony for a short-lived
  subscriber JWT, opens an upstream subscription against the Mercure hub
  (`{ hubUrl, topic, token }` discovery payload), and pipes the upstream
  `text/event-stream` body straight back to the browser as same-origin
  SSE. `useAclEventStream` listens for `acl-changed` events and
  invalidates `['user-data']`, which — combined with
  `useAclVersionWatcher` — refreshes the public navigation, the admin
  sidebar, and any per-page content within ~1 RTT, without requiring the
  user to click. Async backend jobs that grant new permissions surface
  in the menu immediately. The previous PHP-FPM-blocking polling
  implementation has been removed; PHP no longer holds long-lived SSE
  connections. Backend setup (Mercure hub Docker compose, JWT secret
  coordination) is documented in `sh-selfhelp_backend/README.md`.
- Shared navigation transform helpers in `src/utils/navigation.utils.ts`
  (`transformNavigationPages`, `selectMenuPages`, `selectFooterPages`,
  `selectProfilePages`) used by both the SSR menu / profile fetch and
  the client `useAppNavigation` hook so SSR and client renders produce
  identical DOM.
- The auth button's profile label is now part of the SSR HTML too
  (`getProfilePagesSSR` + `AuthButton.initialProfilePages`). German
  users no longer see "Profile" flash into "Profil"; the translated
  text is in the very first painted frame.

### Changed
- The login button (and any unauthenticated visit to `/admin/...`)
  now lands on the CMS-managed `/login` page. The static
  `/auth/login` route is reserved for the documented runtime
  fallback when the CMS payload is empty or unreachable.
- `src/config/routes.config.ts` now publishes the canonical
  CMS-managed URLs for every system page (`/login`,
  `/two-factor-authentication`, `/reset`, `/validate`, `/profile`,
  `/no-access`, `/missing`, `/agb`, `/impressum`, `/disclaimer`).
- The CMS admin sidebar's "Footer Pages" group now shows system
  pages with a `footer_position` (privacy, agb, impressum,
  disclaimer) so admins can find and edit them. The same pages
  also still appear under "System Pages → Legal" for the
  browse-by-purpose mental model.
- The avatar dropdown in the public header gracefully falls back to
  `Profile` + `Logout` items when the CMS catalogue contains no
  profile-related pages (the default after the `profile-link`
  page was deleted in `Version20260425110000`).
- `axios` base URL is now `/api` (the BFF). All `localStorage` token
  handling is gone; cookies are the single source of truth. Axios stays
  because of interceptors and the `AxiosResponse<T>` surface used across
  40+ clients — see `src/api/base.api.ts` for the full rationale.
- React Query tiered caching: `PAGE_CONTENT`, `FRONTEND_PAGES`,
  `ADMIN_PAGES`, `LOOKUPS`, `LANGUAGES`, `USER_DATA`, `STATIC`,
  `REAL_TIME`, `DEFAULT`. Every `useQuery` picks one tier; no legacy
  alias remains.
- Pages are fetched by **keyword** instead of by numeric id. Rationale
  in `ssr-bff-architecture.md` §5.
- Admin store keeps `selectedKeyword` (a string) instead of a deep page
  object, so inspector edits no longer re-render the tree.
- Language selection writes `sh_lang` cookie and scopes invalidation to
  `frontend-pages` + `page-by-keyword` only.
- Next.js `middleware.ts` renamed and relocated to `src/proxy.ts` for
  Next 16 compatibility.

### Fixed
- The login button no longer dead-ends on the static
  `/auth/login` fallback when the CMS-managed `/login` page is
  available. Migration `Version20260425110000` flips
  `is_open_access = 1` on the auth pages so the BFF returns the
  payload to anonymous users; clearing the Redis cache
  (`redis-cli FLUSHALL`) is required after the migration since the
  Symfony `cache:pool:clear` command only releases in-memory locks.
- The `/validate/[i:uid]/[a:token]` URL pattern from registration
  emails now resolves correctly: the slug catch-all special-cases
  three-segment slugs starting with `validate` and `ValidateStyle`
  reads `uid` and `token` from `params.slug`.
- Access-token-expired SSR navigations no longer 404: `src/proxy.ts`
  rotates tokens *before* Server Components read cookies.
- Silent refresh now covers every HTTP method (GET / POST / PUT / PATCH
  / DELETE) via request buffering + replay in the BFF catch-all.
- Mantine input labels, CMS forms, login form and admin navbar no longer
  throw "Hydration failed" — fix set combines isomorphic DOMPurify,
  pure-string `sanitizeHtmlForInline`, and targeted
  `suppressHydrationWarning` on password-manager autofill targets.
- `LanguageTabsWrapper` "Maximum update depth" crash resolved by
  deriving state with `useMemo` and sharing a frozen empty-array constant.
- BFF cookie-rotation ordering: refresh-pair is now written before any
  body-carried pair, so the newest tokens win.
- Hover-prefetch and page-content caches now share the same key
  (`page-by-keyword`), so the prefetch actually warms the render path.
- `DebugMenu` no longer issues `/admin/pages` and a redundant
  `/pages/language/{id}` request on every public page load. Heavy
  data subscriptions moved into a panel that is only mounted while
  the menu is open.

### Removed
- Every browser-side JWT / `localStorage` token helper and related
  `jwt-decode` dependency.
- Static `src/app/privacy/{page,layout}.tsx` — the privacy notice is now
  seeded into the CMS by a backend Doctrine migration and rendered by
  the slug catch-all. The hardcoded `/privacy` link in
  `WebsiteFooter.tsx` was also removed.
- The `page.tsx` files of `no-access` and
  `two-factor-authentication` — both were static
  re-exports that took precedence over the slug catch-all and
  prevented the CMS-managed pages from rendering. The static
  `/auth/login` and `/auth/two-factor-authentication` routes are
  retained as the documented fallback target.
- `profile-link` and `logout` page rows on the backend (deleted by
  `Version20260425110000`). They were navigation labels with no body
  content; the avatar dropdown now synthesises `Profile` + `Logout`
  items from the route table when no profile-related CMS pages
  exist.
- `PageContentContext`, `EnhancedLanguageProvider`,
  `useNavigationRefresh`, the old `usePageContent` hook, the legacy
  `page-content` query key, and the `middleware.ts` file at the repo
  root.
- `CORS_CONFIG` block, `isRefreshing` dead code in `AuthButton`,
  `useInvalidateUserData`, the standalone `/api/auth/refresh` and
  `/api/auth/me` routes (folded into the catch-all), and the
  pre-existing `server.api.ts`.
- Direct `dompurify` import — every sanitizer now goes through
  `isomorphic-dompurify`.

### Dependencies
- Mass upgrade wave on same-majors: Mantine 9.0.1 → 9.0.2, Tiptap
  3.10 → 3.22, Next 16.0.3 → 16.2.4, TanStack Query 5.90 → 5.99,
  axios 1.13 → 1.15, plus 40+ minor bumps.
- Safe majors applied: `@types/node` 25, `html-react-parser` 6,
  `react-dropzone` 15, `knip` 6.
- Deferred: `eslint` 10 (waits on `eslint-config-next`), `typescript`
  6 (tsconfig migration).

---

## v0.0.2

- Replaced MUI with Mantine v8.
- Added Tailwind CSS.
- Adopted Refine for routing + auth orchestration.
- Zustand for state management.
- Dark / light / auto theme toggle.
- 2FA support.

---

## v0.0.1

- Initial commit.
- MUI v5, React v18, Next.js v14.
