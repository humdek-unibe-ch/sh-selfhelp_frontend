/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# AI-Generated Sections — Prompt Flow & Authoring Guide

Audience: Developers and integrators.
Status: active.
Applies to: SelfHelp2 Next.js frontend (cross-platform with the react-expo native renderer).
Last verified: 2026-12-09.
Source of truth: Runtime renderers in this repo, the live backend style schema, and the committed `style-schema.snapshot.json` in this folder.

This folder is the **frontend-side companion** to the LLM workflow that
produces importable section JSON for SelfHelp pages. The prompt itself is
generated on the backend from the live style/field schema; this guide
explains how the pieces fit together, the **current** field-naming and
field-scope contract, and how the curated examples here are kept valid.

> Naming contract (2026-06-22 prefix drop): portable cross-platform fields
> are **unprefixed**. `web_*` is web-only, `mobile_*` is native-only. The
> only reserved `shared_*` names left are **`shared_width`**,
> **`shared_height`**, **`shared_icon`**. Anything else with a `shared_` or
> `mantine_` prefix is obsolete and will not exist in the catalog.

## Where the prompt actually lives

| Artefact | Path | Editable? |
| --- | --- | --- |
| Hand-maintained prompt base (stable rules) | `sh-selfhelp_backend/docs/ai/prompt_template_base.md` | **Yes** |
| Live API endpoint (base + dynamic catalog) | `GET /cms-api/v1/admin/ai/section-prompt-template` | n/a (runtime) |
| Machine-readable catalog | same endpoint with `?format=json` | n/a |
| Task-filtered catalog | same endpoint with `?styles=card,simple-grid,…` | n/a |
| Offline snapshot of the rendered prompt | `sh-selfhelp_backend/docs/ai/ai_section_generation_prompt.md` | No (regenerated, **not** the runtime source) |
| Curated example JSON | `../../../examples/sections/*.json` | Yes (manual curation, validated) |
| DB-free schema snapshot used by validation | `style-schema.snapshot.json` (this folder) | No (regenerated from the live schema) |

The endpoint composes `prompt_template_base.md` with a **dynamically
generated catalog** built from the backend `StyleSchemaService`. Each style
in the catalog now exposes its `renderTarget` (`web` / `mobile` / `both`),
and each field exposes its backend **scope** (`content` / `common` / `web`
/ `mobile`), type, default, options, and help/placeholder. The scope decides
where the field goes in the bundle (see below). Editing the base
file and re-hitting the endpoint is enough — no rebuild, no migrations.

## What the LLM produces

A single JSON **section bundle** — an object
`{ "format": "selfhelp/section-bundle", "version": "3.0", "sections": [ … ] }` —
that the admin UI's **Import Sections** flow accepts at:

```text
POST /cms-api/v1/admin/pages/{page_id}/sections/import
```

The importer pre-validates the entire tree before writing anything and
returns an error list (`{path, type, detail}`) on failures — unknown
styles, unknown fields, invalid field-for-style combos, unknown locales,
a text under `properties` (`text_in_properties`) or a property under
`texts` (`property_in_texts`), a text for an item a structured property
does not list (`unknown_text_key`), missing required keys. A bare array, another
`format` or another `version` is refused first, with `400 bundle_format` or
`400 bundle_version`.

## The field-scope ⇄ place contract

A section of a bundle holds its values in two objects, `properties` and
`texts`, and nothing else besides `section_name`, `style_name` and
`children` (any other key is refused with `unknown_key`). Every field carries
a backend-assigned **scope**, and the scope decides which of the two it goes
into. Never re-derive scope on the consumer side — read it from the catalog.

| Scope | Meaning | Goes into | Example |
| --- | --- | --- | --- |
| `content` | Translatable, user-visible text | `texts`: key → a **real** locale (`en-GB`, `de-CH`) → text | `"texts": { "text": { "en-GB": "Hello", "de-CH": "Hallo" } }` |
| `common` | Cross-platform behaviour/presentation | `properties`: name → one plain value | `"properties": { "cols": "2" }` |
| `web` | Web-only enhancement | `properties` | `"properties": { "web_cols_lg": "3" }` |
| `mobile` | Native-only override | `properties` | `"properties": { "mobile_size": "lg" }` |

The five settings of every section (`condition`, `data_config`, `css`,
`css_mobile`, `debug`) are ordinary properties: they go into `properties`
like any other. There is no language-independent locale (`all`) any more and
no `content` wrapper around a value. A text is written for **every content
language** of the install and always for the default language.

The words of an item of a structured property (the `options` of a `select`)
are texts under the key `<field>.<item id>` — for an option, its `value`:

```json
{
  "style_name": "select",
  "properties": { "name": "mood", "options": [{ "value": "good" }, { "value": "bad" }] },
  "texts": {
    "label": { "en-GB": "Mood", "de-CH": "Stimmung" },
    "options.good": { "en-GB": "Good", "de-CH": "Gut" },
    "options.bad": { "en-GB": "Bad", "de-CH": "Schlecht" }
  }
}
```

Omit any field whose value equals the database default — the catalog lists
the default for every field, and compact JSON is the goal.

## Three render targets, one JSON

The same JSON renders in three places, so authoring is **semantic-first**:

| Target | Renderer | `css` (Tailwind) | `css_mobile` |
| --- | --- | --- | --- |
| Desktop web | this repo (Next.js + Mantine v9) | applied | applied below `md` |
| Mobile web | same renderer, narrow viewport | applied | applied below `md` |
| Native mobile | react-expo (HeroUI Native + Uniwind) | **ignored** | applied through the allow-list/remap pipeline |

Practical rules the prompt enforces:

1. **Prefer semantic styles and unprefixed common fields** for structure
   and meaning (`card`, `stack`, `simple-grid`, `alert`, `badge`,
   `accordion`, `tabs`, `timeline`, `list`, …). A flex container hand-built
   from `<div class="flex flex-col">` is invisible to native — use `stack`.
2. **`css` is web Tailwind.** Responsive, `dark:`, `hover:`, `focus:`
   variants are fine here; they never reach native.
3. **`css_mobile` is the cross-platform layer.** It must contain only
   classes the shared Uniwind allow-list supports. On web its tokens are
   auto-prefixed with `max-md:` (apply <768px); on native they go through
   the classifier. Tokens outside the allow-list are **dropped on native**
   (they silently vanish) — keep those in `css` instead.
4. **Native theme** comes from semantic fields / HeroUI theme tokens, not
   from web `dark:` classes.
5. **Accessibility**: meaningful heading order (`title_order`), real
   `alt`/labels, readable contrast, and ≥36–44px mobile tap targets
   (`button` size `md`+).

### `css_mobile` runtime behaviour (verified)

`getCssClass()` in `BasicStyle.tsx` composes
`section-{id}` → `css` → mobile-prefixed `css_mobile`:

- Each `css_mobile` token without an existing viewport gate is prefixed
  `max-md:` so the mobile value wins below the `md` breakpoint.
- Tokens that already carry a viewport prefix (`sm:`, `md:`, `max-md:`, …)
  are kept verbatim.
- Stacked variants (`dark:`, `hover:`) are preserved.

The native renderer reads the raw `css_mobile` field and classifies each
token via `@selfhelp/shared` (`classifyClassString`): **allow** (kept),
**remap** (rewritten to a native-safe equivalent), or **drop** (removed).
The validator in this folder fails any example whose `css_mobile` contains
a dropped token, so non-portable tokens cannot land in a curated example.

## Canonical responsive recipes

| Need | Pattern |
| --- | --- |
| Responsive grid | `simple-grid` with `cols` (cross-platform base, e.g. `"1"`) + web overrides `web_cols_sm` / `web_cols_md` / `web_cols_lg` |
| Explicit column spans | `grid` + `grid-column` with the unprefixed `grid_span` |
| Wrapping button/badge row | `group` + `css_mobile: "flex-wrap"` |
| Card | `card` → `card-segment` (padding via `css`), `min-w-0 overflow-hidden` to protect narrow widths |
| Long text | `text` with `css: "break-words"` |
| Disclosure | `accordion` → `accordion-item`; `tabs` → `tab` |
| Form | `form-record` / `form-log` → inputs (`text-input`, `textarea`, `select`, `checkbox`) |

Per-field names, defaults, options, help and `renderTarget` always come
from the **live catalog** — this guide intentionally does not duplicate the
full field list (that is exactly how drift crept in before).

## Curated examples

All curated examples now live in the consolidated [`examples/`](../../../examples/README.md)
tree at the repo root. The single-section samples below are under
[`examples/sections/`](../../../examples/sections/); importable page bundles are
under `examples/cms-in-cms/`. Every file under `examples/sections/` is importable
as-is and is validated in CI (see below):

| File | Demonstrates |
| --- | --- |
| `all-styles-showcase.json` | A compact tour across categories (typography, layout, media, feedback, disclosure, lists/timeline, form). |
| `developer-profile-card.json` | A single profile card: avatar image, badges, title, text, CTA button. |
| `modern-team-list.json` | A vertical team list using `list` + `list-item`. |
| `modern-team-ui-mantine.json` | Responsive team grid with `simple-grid` (`cols` + `web_cols_*`) + `card`. |
| `modern-team-ui-tailwind.json` | The same semantic grid, enhanced with **web-only** `css` polish (gradient text, hover shadow) that degrades gracefully on native. |
| `sample-travel-blog.json` | Responsive blog-card grid with images, badges and CTAs. |

There is no `mantine_*`, no obsolete `shared_*`, and no `web_cols`/
`web_grid_span`/`web_vertical_spacing`/`web_title_order` anywhere — those
fields no longer exist.

## Automated validation (DB-free)

Drift can't silently return: examples are validated against the committed
`style-schema.snapshot.json` (a snapshot of the live backend catalog), so
no database is needed.

```bash
# one-shot CLI
npm run validate:ai-examples        # → node scripts/validate-ai-examples.mjs

# the same checks run in the test suite
npx vitest run src/app/components/frontend/styles/__tests__/aiExamples.validation.test.ts
```

`scripts/validate-ai-examples.mjs` checks, per example: JSON shape and the bundle
envelope (`bundle_format`, `bundle_version`), known style, no other key on a
section, valid-field-for-style, no obsolete naming (`mantine_*` / non-reserved
`shared_*`), where a field goes (`text_in_properties` / `property_in_texts`),
real locales and the default language in every text, the text keys of the items
of a structured property (`unknown_text_key`), slot parent/child constraints,
`renderTarget` warnings, default-omission warnings, and `css_mobile`
classification (errors on dropped tokens) using `@selfhelp/shared`.

When the backend schema changes, refresh the snapshot from the backend's style
audit: `php scripts/build-style-audit.php` in `sh-selfhelp_backend` (reads the
database) writes `docs/reference/styles/style-field-audit.generated.json`, then
`node scripts/refresh-style-schema-snapshot.mjs` here copies what the validator
needs from it. Re-run the validator.

## Frontend code that backs the prompt's promises

| File | What it does |
| --- | --- |
| `src/app/components/frontend/styles/BasicStyle.tsx` | `getCssClass` composes `css` + auto-prefixed (`max-md:`) `css_mobile`. |
| `src/app/components/frontend/styles/mantine/SimpleGridStyle.tsx` | Reads `cols` + `web_cols_sm/md/lg`. |
| `src/app/components/frontend/styles/mantine/GridColumnStyle.tsx` | Reads `grid_span`. |
| `style-schema.snapshot.json` (this folder) | DB-free snapshot of the live catalog used by validation. |
| `scripts/validate-ai-examples.mjs` | Schema-driven, DB-free example validator (replaces the old field-patching `fix-ai-examples.mjs`). |
| `src/app/components/frontend/styles/__tests__/aiExamples.validation.test.ts` | Runs the validator as a Vitest drift guard. |

## Improving the prompt

When a generation goes wrong:

1. Reproduce with a focused snippet of the produced JSON.
2. Identify the structural root cause (wrong scope/locale, missing rule,
   ambiguous wording).
3. Edit `sh-selfhelp_backend/docs/ai/prompt_template_base.md` (stable rules
   only — never hardcode per-style field names there).
4. Hit `GET /cms-api/v1/admin/ai/section-prompt-template` to confirm the
   catalog still resolves; optionally regenerate the offline snapshot.
5. If you touched the schema, refresh `style-schema.snapshot.json` and run
   `npm run validate:ai-examples`.

Keep the prompt **declarative** (rules + worked examples); LLMs follow
concrete examples better than negations.
