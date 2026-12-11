<!--
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
-->

# CMS Option Labels

Audience: CMS administrators and editors.  
Status: active.  
Applies to: CMS app form fields with options.  
Last verified: 2026-12-09.  
Source of truth: CMS section inspector and public rendering.

## Authoring rules

- Open the option-based field in the section inspector. One grid shows the stable code and a label field for every public language.
- Keep codes short and permanent (for example `release`, `feature`). Once an option is saved, its code can no longer be edited: it names one answer for as long as the option exists, and records that already store it keep that meaning.
- Enter a label for the default language. Another language may stay empty; it then shows the default language's label (greyed out in the field) until you type one.
- Sort controls display order; Disabled keeps a code configured without offering it for new selections. To retire an option, disable it.
- Do not store translated labels in records; records keep only codes.

The inspector reports the exact row and language for empty default labels, duplicate or invalid codes, and invalid sort values.

If you delete an option and later add a code that records of this section used before, the save shows the notice "Option values already in use": those records show the new option again. Check that it means the same thing.

## Template usage

Use generated tokens when you want the readable label:

- `{{_category_label}}` for single selects
- `{{_tags_labels}}` for multi selects

These generated fields are read-only and come from runtime hydration.

When the list or record holder has a **Scope**, put the scope in front of the generated token, as for any other field: with scope `team_member`, write `{{team_member._role_label}}`. The shipped CMS-in-CMS templates do this (a team member shows *Leitende Entwicklung* in German and *Lead Engineer* in English from one stored code `Lead`).

The generated tokens belong to `entry-list` and `entry-record` compositions. A **data view** and the cells of a list draw the stored value as it is, so keep the codes readable (`Approved`, `Scheduled`) wherever a data view shows them, and use a composition when a translated label is needed.

If an option has no label in the visitor's language, SelfHelp shows the default language's label; if it has none there either, it shows the code.
