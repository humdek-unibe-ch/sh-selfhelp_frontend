<!--
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
-->

# CMS Option Label Contract

Audience: Frontend and backend engineers.  
Status: active.  
Applies to: SelfHelp2 CMS option-based styles (`select`, `radio`, `combobox`, `segmented-control`).  
Last verified: 2026-12-09.  
Source of truth: `@selfhelp/shared` option helpers and text keys, backend `OptionLabelHydrator` and `StructureTexts`, style renderers, and `OptionCatalogEditor`.

An option has two parts that live in two places:

- the style's catalog field (a property, language-neutral): the stable option codes, their order and optional metadata. An item is `{ value, sort?, disabled?, meta? }`.
- the label of each option (a text, one per language): stored in the text store under the item text key `<catalog field>.<code>` (`options.release`). `@selfhelp/shared` writes and reads the key through `textItemKey` / `parseTextItemKey`; the PHP side and the shared encoder test read one fixture file, `sh-selfhelp_backend/tests/fixtures/text-store/key-encoding.json`, so both agree.

Catalog field names are `options` (select), `radio_options`, `combobox_options`, and `segmented_control_data`. They all use the same shared parser and resolver.

Submitted user rows store only the option code. During entry-list hydration, backend adds system fields:

- `_{field}_label` for single choice
- `_{field}_labels` for multi choice

These generated fields are read-only and reserved.

## Reserved keys

Keys matching `_{field}_label` and `_{field}_labels` are system namespace. User-authored data columns cannot use them.

## Fallback chain

The server resolves the label when it renders a section (published or preview), so a client draws what it is given:

1. the text in the requested language
2. the text in the default language
3. no text: the item carries no `label` and the renderer shows the option code itself

The renderers call `resolveOptions(catalog)` of `@selfhelp/shared`: `label` when the item has one, else `value`. There is no client-side language chain.

## Renderer alignment

- Web renderers (`SelectStyle`, `RadioStyle`, `ComboboxStyle`, `SegmentedControlStyle`) and mobile renderers use the same shared resolver from `@selfhelp/shared`.
- Hidden input form submission remains unchanged: the selected code is posted, not the label.
- Backend multiplicity comes from the owning style (`is_multiple` or `web_combobox_multi_select`), not from the number of selected codes.

## Admin editor

The section inspector shows one grid for the catalog. Each row has the code, one label field per language (the shared text input, which shows the default language's text greyed out where a language has none), optional sort order, and the disabled state. The labels live in the section form store as `itemTexts` and travel in the save as `itemTexts[{ fieldId, itemId, languageId, value }]`; an empty value removes a text. Save is blocked for empty, duplicate or malformed codes, invalid JSON, non-numeric sort values, or a missing label in the default language.

The code of a saved option is read-only: it names one answer for as long as it exists, so renaming it would change what the stored answers mean. Retire a code with **Disabled**. When a save adds a code that earlier data of the section used, the save answer lists it in `reused_values` and the editor shows a persistent notice.

## Old shapes

There is no `option_labels` field and no `text` / `label` member kept in a stored catalog: the labels of an option are texts of the item, in the text store. A bundle of an older version (`2.0`) is refused with `400 bundle_version`.
