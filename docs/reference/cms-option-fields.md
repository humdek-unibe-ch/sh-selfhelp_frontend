<!--
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
-->

# CMS Option Fields Reference

Audience: Developers and technical operators.  
Status: active.  
Applies to: Option-based CMS styles.  
Last verified: 2026-12-09.  
Source of truth: `@selfhelp/shared/src/content/optionLabels.ts`, `@selfhelp/shared` text keys (`textItemKey`), backend `OptionLabelHydrator` and `StructureTexts`, and the section inspector's option editor.

## Field contract

- Catalog (a property, one value for everybody): `options`, `radio_options`, `combobox_options`, or `segmented_control_data`, depending on style. An item is `{ "value", "sort"?, "disabled"?, "meta"? }`. The `value` is the code that names one answer for as long as the item exists. The stored catalog holds no label.
- Label of an option (a text, one per language): kept in the text store under the key `<catalog field>.<code>` (`options.release`; a code with characters outside letters, digits, `.`, `_`, `-` is written percent-encoded by `textItemKey`). A text for a code the catalog does not list is refused with `400 text_item_unknown`.
- When the server renders a section (published or preview) it fills `label` into every catalog item in the visitor's language: the requested language, then the default language. An option with no text carries no `label` and shows its code (`resolveOptions` of `@selfhelp/shared`).

Example, as a bundle section (`3.0`):

```json
{
  "style_name": "select",
  "properties": {
    "name": "category",
    "options": [
      { "value": "release", "sort": 1 },
      { "value": "feature", "sort": 2, "disabled": true }
    ]
  },
  "texts": {
    "options.release": { "de-CH": "Release", "en-GB": "Release" },
    "options.feature": { "de-CH": "Funktion", "en-GB": "Feature" }
  }
}
```

In the admin save request the same labels travel as `itemTexts`: `{ "fieldId": <id of options>, "itemId": "release", "languageId": 2, "value": "Release" }`. An empty value removes the text.

## Generated runtime fields

- `_{field}_label`
- `_{field}_labels`

Generated fields are runtime-only projection values for interpolation (`{{_category_label}}`) and must not be persisted as user data.

Single styles generate `_label`. Multi select and multi combobox generate `_labels`, even when the current row contains only one code. The backend rejects submitted data keys matching either reserved pattern.

## Validation

- Codes are required and unique within a catalog.
- Codes may contain letters, digits, `.`, `_`, and `-`, and must start with a letter or digit.
- The default language needs a non-empty label for every code; another language may stay empty and shows the default language's text.
- `sort`, when present, must be numeric; the editor writes the row order as `sort`.
- `disabled`, when true, keeps the option visible but prevents selection on web and mobile.
- Invalid catalog JSON blocks section save.
- A saved code is read-only in the editor: it names one answer. To retire it, disable it. When a save adds a code that earlier data of the section already used, the answer lists it under `reused_values` and the editor shows a notice ("Option values already in use").

Radio-card `description` members are read as `meta.description`; metadata is preserved when the grid saves the catalog.
