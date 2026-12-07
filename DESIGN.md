---
name: SelfHelp 2 admin
description: The admin look is Mantine 9 defaults plus a small set of shared parts; screens are built from them, never restyled.
colors:
  primary: "#228be6"
  danger: "#fa5252"
  warning: "#fab005"
  success: "#40c057"
  neutral: "#868e96"
  ink: "#212529"
typography:
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.55
  secondary:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "0.75rem"
rounded:
  sm: "4px"
  md: "8px"
spacing:
  xs: "10px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "32px"
---

# Design System: SelfHelp 2 admin

## Overview
A working tool for researchers: calm, dense where the data is dense, plain words. The look is Mantine's defaults; the identity lives in structure and wording, not decoration. `src/theme.ts` sets no colours, fonts or radii yet, so do not add any in a screen; a theme change is its own task. One look across all admin screens (rule 12.2): if a screen needs something a shared part cannot do, extend the shared part for everyone.

## Colors
- **Colour means state, nothing else:** red = error or destructive, yellow = waiting or warning, green = done, blue = information or the primary action, gray = off, neutral or secondary text.
- Always pair colour with a word or icon. No hex values in screens: use Mantine props (`c="dimmed"`, `color="red"`) or `var(--mantine-color-*)` in CSS modules; `light-dark(...)` for both schemes.

## Typography
Mantine's system stack. The page title comes from `PageHeader` (an `h1` at `h2` size); sections use `Title order={2..4}` in order. Body `sm`, secondary `xs` with `c="dimmed"`. Numbers in table columns use tabular figures (CSS module). Monospace only for ids and code. Sentence case for labels, buttons and messages; screen names in the menu use Title Case as the screen registry does.

## Layout
Spacing scale `xs` inside a control group, `sm` between related fields, `md` between blocks, `lg` to `xl` between page sections. Stack vertical blocks with `Stack gap="md"`. **First screen:** at 1440x900 at most two blocks sit above the first content row, and real content is visible without scrolling. Related fields side by side in a grid; a modal never scrolls (widen it and use columns). Filters, tabs and selection live in the URL (`nuqs`).

## Elevation & Depth
Flat. One surface level: `Paper withBorder`. No shadows for decoration, no nested cards, no side-stripe borders.

## Shapes
Mantine default radius (`md`). Pills only for small controls such as badges.

## Components
Use the shared parts; do not copy them (paths under `src/app/components/`):
- `ModalWrapper` (`shared/common/CustomModal/`): every modal, with the standard header, footer and buttons.
- `PageHeader` with `back={{ label, href }}` (or `BackButton` from `shared/common/BackButton.tsx` where there is no `PageHeader`): the one back control, a subtle button with an arrow left of the page title, named after the list it returns to ("All users", "All apps", "All plugins"). No other back link styles.
- Dropdowns and date pickers: the admin shell applies `cms/admin-shell/admin-theme.ts`, so every Select, MultiSelect, Autocomplete, TagsInput and date picker opens docked flush under its input at its width, like the admin search. Do not pass `comboboxProps` or `popoverProps` that undo the docking (offset, width) without a reason. Participant pages are not affected.
- Tabs: Mantine `Tabs` with a 16 px icon on the left, a count `Badge` on the right where the tab is a list, the selected tab in the URL (`?tab=`), panels with `pt="md"` (Audit Logs, Plugin detail, Participant timeline).
- `PageHeader`, the filter card (`Paper withBorder`, labelled selects and "Date From" / "Date To" in one row, then `FilterActions`: changes wait as a draft until Apply Filters, which stays disabled until something changed; Reset; Refresh), `EmptyState` (with an optional `action`): `shared/common/`. Reference: Scheduled Jobs.
- Admin table (`adminTableClasses`, `SortHeader`, `AdminTableFooter`): `cms/shared/admin-table/`. Row actions in the fixed order: view, download, edit, delete; rare or destructive ones in a `Menu`, delete last and red.
- `AdminShell` with an `aside` and `InspectorLayout` for edit-in-place screens (page editor is the reference); `DecisionDialog` when the server asks before it writes; `LockedField`, `FieldLabelWithTooltip`, `collapsible-section`, `locale-tabs`.
- Errors from requests go through `showErrorNotification`; one green notification per successful action.
- Icons: `@tabler/icons-react` only.

## Do's and Don'ts
Do
- Name the job of the screen as the researcher's questions before sketching; read the real data and give every state (waiting, overdue, done, failed, skipped, hidden, empty) a visible place.
- Put the answers one click away: what comes next and what did not happen, with the reason in a sentence, as their own tabs with counts next to the history (participant timeline), not as boxes stacked above it.
- One row per thing (merge a job's planned, converted and outcome events), causes with their effects, long chains folded.
- History as the shared admin table; details in an expanded row; few filters by meaning, in the shared filter card with Apply Filters.
- An expanded row's details start where the text of the row they open from starts (past its icon and its indent), never at the cell edge or under the icon.
- Show the exact time next to a relative one ("Fri 12:54, 3 hours ago"); a test participant's clock decides what is overdue.
- Sketch 2 or 3 structures and agree one before building; look at the real page at 1440x900 and 1366x768, light and dark.

Don't
- No raw `Modal`, hex colours, `style={{}}` for spacing or colour, new UI or icon libraries.
- No row of stat cards, cards inside cards, eyebrow labels, gradient text or decorative motion.
- No stack of boxes (title, tools, summary, filters) that pushes content below the first screen.
- No sentence repeated in a badge, a column and a title; no technical values (ids, hashes, enum names) as the main text.
- No filter chip per technical field, no segmented buttons as filters (use a labelled select like the other lists); no modal opened from a modal.
