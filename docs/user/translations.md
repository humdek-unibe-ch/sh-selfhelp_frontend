<!--
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
-->

# Translations

Audience: CMS administrators and content editors (non-technical).
Status: active.
Applies to: SelfHelp2 admin Translations screen (`/admin/translations`).
Last verified: 2026-12-11.
Source of truth: Observable behaviour of the Translations screen in this frontend build.

One place to see what still needs translating, edit texts in the editors that match how each value is stored, send a file to an agency, and publish the pages that changed.

You open the screen with any one of these read rights: actions, assets, data, languages, menus, pages or texts (`admin.action.read`, `admin.asset.read`, `admin.data.read`, `admin.language.read`, `admin.navigation.read`, `admin.page.read`, `admin.text.read`). The list shows only the kinds your rights allow; someone who may only edit system texts sees the system and global units. Saving, importing and publishing still need the usual rights on each page, action, menu, asset, data table or text; **Import** shows only with one of the write rights (`admin.action.update`, `admin.asset.update`, `admin.data.read`, `admin.navigation.update`, `admin.page.update`, `admin.text.update`). Variable autocomplete needs page read (`admin.page.read`).

Search for **Translations** in the admin sidebar. On a narrow screen, open the sidebar with **Open navigation** first.

## What you see

1. **Header** — title, the language pair (source → target), Export, and Import (Import only when you hold an apply right).
2. **Summary cards** — for every language except the site default, how many texts are missing per kind (pages, sections, actions, menus, navigation settings, assets, records, plugin items, global values, system texts). Click a card to work in that language.
3. **Filters** — language, kind, status (missing or all), search, and rows per page. They start hidden: click **Filters** in the header to show or hide them (the button shows how many filters are set, and the screen remembers your choice). The language list also offers the site default for system and global texts ("Deutsch (de-CH): system and global texts"): those have a built-in or global text to translate from even in the default language.
4. **Work area** — a list on the left and one editor on the right:
   - **List** — texts grouped by item, with a status dot (missing, translated, saved, refused), the field label, and the source as one line of plain text.
   - **Editor** — the selected text: rendered source, target in the editor that matches how the value is stored (plain input for menu labels, titles and other plain texts; rich text or single-line with variables for HTML fields; markdown or code in Monaco), live checks for formatting tags (HTML only) and variables, Skip, and **Save and next** (Ctrl+Enter / Cmd+Enter). Use **Open in editor** to jump to the item’s own screen (a system text opens the [System texts](system-texts.md) screen, a global value the global values on `sh-global-values`).
5. **Pages to publish** — pages whose draft text differs from what visitors see. Publish one page or several you are allowed to publish.
6. **Export / Import** — download or upload XLIFF 1.2 or CSV for professional translators (details below).

The default language’s own text stays in each item’s own editor (page, action, menu, record). This screen edits the other languages.

A text of a section is one row, however many pages show that section. **Open in editor** goes to the first of those pages you may read, and a save goes through the first page you may edit that shows the section, so that page must not be locked by someone else.

## Editing on the screen

1. Pick the language and click **Apply** on the filters (or open a summary card).
2. Select a row in the list (or use Up/Down). On a narrow screen the editor replaces the list; use **Back to list** to return.
3. Change the target. Plain fields such as menu labels and page titles display what you type, including characters like `&`. HTML fields use the rich or mention editor. Markdown and code use Monaco. Empty clears the translation (it counts as missing again). Type `{{` to insert a variable when you hold page read and the unit has variables.
4. Watch the checks: for HTML texts they warn if a formatting tag is missing; for every text they warn if a variable is missing. They never block Save.
5. Click **Save and next** or press Ctrl+Enter. If a save is refused, the reason is shown in plain language (no right, page locked, source or target changed elsewhere, stale record, and so on). For source/target conflicts, reload and try again.
6. If an action has queued jobs, the screen asks once whether to apply the new text to those jobs, keep them, or cancel them (“apply the text changes” is preselected).
7. When pages appear under **Pages to publish**, publish them so visitors see the new language.

Expected result: the list status updates, the next missing or listed text is selected, and visitors still see the old draft until you publish.

## Export and import (agency)

1. **Export** — choose language, kind, status and format (XLIFF 1.2 or CSV), then download. Formatting tags and `{{variables}}` are locked in the file. Send the file to the agency; do not rename the unit ids.
2. **Import** — choose the returned file and click **Preview**. Review the text and counts for new, changed, unchanged, conflicting and refused lines. Lines that lose a tag or a variable are refused (`tags_mismatch` / `variables_mismatch`). Tick **Accept** only for conflicts you still want to overwrite. Choose what to do with queued jobs when listed, then click **Apply** to see how many lines were saved, unchanged or refused.
3. Publish pages from **Pages to publish** after a successful apply.

The server does not keep the file: each preview and each apply uploads it again. For a longer agency walkthrough see the backend guide *Translating with an agency* in the SelfHelp backend docs.

## Menus

Menu item texts edited here (or in the menu builder) keep a history. In the Menus builder, open **History** on an item to see earlier labels and descriptions.
