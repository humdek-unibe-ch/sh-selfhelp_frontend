---
name: SelfHelp 2 admin
description: The admin look is Mantine 9 defaults plus a small set of shared parts; screens are built from them, never restyled.
colors:
  action-blue: "#228be6"
  destructive-red: "#fa5252"
  waiting-yellow: "#fab005"
  done-green: "#40c057"
  quiet-gray: "#868e96"
  ink: "#212529"
  rule-gray: "#dee2e6"
  paper: "#ffffff"
  paper-dark: "#242424"
typography:
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 700
    lineHeight: 1.35
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.45
  secondary:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.75rem"
    lineHeight: 1.4
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace"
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
components:
  button-primary:
    backgroundColor: "{colors.action-blue}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    height: "36px"
  button-destructive:
    backgroundColor: "{colors.destructive-red}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    height: "36px"
  card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "16px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "36px"
---

# Design System: SelfHelp 2 admin

## Overview

**Creative North Star: "The Lab Notebook"**

A working tool for research teams: calm, plain and exact. It is dense where the data is dense, and the words are short and plain. Like a lab notebook, every page is an orderly record that a researcher can trust and come back to. The look is Mantine's defaults. The identity lives in structure and wording, not in decoration.

The root theme (`theme.ts`) sets only component defaults: accessible names, modals that do not close by accident, badges that are never cut off. It sets no colours, fonts or radii, so do not add any in a screen; a theme change is its own task. The admin shell adds `cms/admin-shell/admin-theme.ts` (docked dropdowns, hue kept in dark mode). There is one look across all admin screens (rule 12.2): if a screen needs something a shared part cannot do, extend the shared part for everyone.

**Key Characteristics:**
- Mantine 9 defaults, no custom palette or fonts.
- Flat, one surface level, borders instead of shadows.
- Colour carries state only, always with a word or icon.
- Shared parts for every repeated pattern: filter card, admin table, page header, modal, count tiles.
- Light and dark, laptop and phone width are all first-class.

## Colors

A neutral working palette. Colour appears only to say what state something is in.

### Primary
- **Action Blue**: information and the one primary action of a screen or modal.

### Secondary
- **Destructive Red**: errors and destructive actions (delete last, in red).
- **Waiting Yellow**: waiting or warning states.
- **Done Green**: done, success, and the one notification per successful action.

### Neutral
- **Quiet Gray**: off, neutral states and secondary text (`c="dimmed"`).
- **Ink**: main text in light mode.
- **Rule Gray**: borders of cards, tables and inputs.
- **Paper / Paper Dark**: the surface in light and dark mode.

### Named Rules
**The State-Only Rule.** Red = error or destructive, yellow = waiting or warning, green = done, blue = information or the primary action, gray = off, neutral or secondary text. Colour never decorates.

**The Word-and-Colour Rule.** Always pair a colour with a word or an icon. Colour alone never says a state.

**The No-Hex Rule.** Screens use Mantine props (`c="dimmed"`, `color="red"`) or `var(--mantine-color-*)` in CSS modules, never hex values. Every colour in a CSS module goes through `light-dark(...)` or a Mantine variable that already switches; never a colour that only works on white.

## Typography

**Body Font:** Mantine's system stack (-apple-system, Segoe UI, Roboto, with Helvetica and Arial as fallbacks)
**Mono Font:** ui-monospace stack, only for ids and code

**Character:** The platform's own sans-serif: familiar, legible and neutral. It lets the data and the wording carry the screen.

### Hierarchy
- **Title**: the page title from `PageHeader`, an `h1` rendered at `h2` size. Sections use `Title order={2..4}` in order.
- **Body**: Mantine `sm`, for all text in tables, forms and descriptions.
- **Secondary**: Mantine `xs` with `c="dimmed"`, for help text, meta lines and counts.
- **Mono**: ids and code only.

### Named Rules
**The Tabular Figures Rule.** Numbers in table columns use tabular figures (set in a CSS module), so columns line up.

**The Matching Names Rule.** Sentence case for messages, descriptions and new labels. Existing names keep the wording the other screens already use, so they match everywhere: screen names in the menu (Title Case, from the screen registry) and the filter card ("Date From", "Date To", "Apply Filters"). Do not "fix" them on one screen.

## Layout

Spacing scale: `xs` inside a control group, `sm` between related fields, `md` between blocks, `lg` to `xl` between page sections. Stack vertical blocks with `Stack gap="md"`. Filters, tabs and selection live in the URL (`nuqs`).

- **First screen:** at most two blocks (header, filters) sit above the first content row, and real content is visible without scrolling on a laptop screen. Count tiles are the one allowed extra block, and the header count folds them away.
- **Within reach:** a control people use while reading a list (rows per page, filters) sits where they already are, never only at the bottom of the list.
- **Full width:** list screens (`AdminPageContainer`) use the whole width of the screen, with no cap and no centring, so a wide screen shows more columns instead of empty margins.
- **Every width, from phone up:** rows of fields and filter rows wrap; side-by-side fields stack; a wide table scrolls sideways inside its own card, never the whole page; nothing important is only reachable by hover.
- **Modals:** a modal never scrolls. Widen it and use columns; on a phone it may go full screen. If a list inside can grow without limit, only that list scrolls in a fixed-height area.

### Named Rules
**The First Screen Rule.** Real content is visible without scrolling on a laptop screen.

## Elevation & Depth

Flat. There is one surface level: `Paper withBorder` (or `Card withBorder`). Depth comes from borders, not shadows. Mantine's shadows are left to its own floating parts (dropdowns, menus, notifications, modals).

### Named Rules
**The One Surface Rule.** No shadows for decoration, no nested cards, no side-stripe borders.

## Shapes

Gently rounded corners at Mantine's default radius `md` on cards, inputs, buttons and modals. Pills only for small controls such as badges. Borders are thin and neutral (Rule Gray, or its dark-mode variable).

## Components

Use the shared parts; do not copy them (paths under `src/app/components/`).

### Buttons
- **Primary:** one filled button for the main action of a screen or modal.
- **Others:** `default` or `subtle` variant.
- **Destructive:** red only for destructive actions.
- **Icon-only:** `ActionIcon` with an `aria-label`.
- **Saving:** a button that saves shows its own loader.

### Inputs / Fields
- **Style:** label above the field, required fields marked by Mantine's `withAsterisk`, help in `description`, the error under the field; no placeholder as the only label.
- **Dropdowns and date pickers:** the admin shell applies `cms/admin-shell/admin-theme.ts`, so every Select, MultiSelect, Autocomplete, TagsInput and date picker opens docked flush under its input at its width, like the admin search. Participant pages are not affected.

### Navigation
- **Back:** `PageHeader` with `back={{ label, href }}` (or `BackButton` from `shared/common/BackButton.tsx` where there is no `PageHeader`) is the one back control. It is a subtle button with an arrow left of the page title, named after the list it returns to ("All users", "All apps", "All plugins").
- **Tabs:** Mantine `Tabs` with a 16 px icon on the left and a count `Badge` on the right where the tab is a list. The selected tab is in the URL (`?tab=`) and panels use `pt="md"` (Audit Logs, Plugin detail, Participant timeline).

### Modals
`ModalWrapper` (`shared/common/CustomModal/`) for every modal, with the standard header, footer and buttons.

### The filter card
`FilterCard` with `FilterActions` (`shared/common/FilterControls.tsx`) on every list screen.
- Every field has a visible label. The fields sit side by side and wrap; the search takes the free width (`flex: '1 1 280px'`).
- Apply Filters, Reset and Refresh sit on a line of their own at the right, so fields and buttons never share a half-filled line.
- Starts hidden: the **Filters** button in the page header (`FilterToggleButton`, same `screenId` as the card) opens and closes it. The button shows how many filters are applied, so a hidden card still says the list is filtered, and the choice stays per screen and browser. Exceptions that stay always shown: a screen where the filters choose what to show (Data Management) and filter cards inside a dialog (no `screenId`).
- Rows per page (10/20/50/100, default 20) is one of its fields.
- Changes wait as a draft until Apply Filters (dates and rows per page too), which stays disabled until something changed.
- Two similar filters say what each applies to ("Deleted tables", "Deleted rows").
- Reference: Assets, Users.

### Admin table
`AdminDataTable` in `cms/shared/admin-table/` for every paged list, built on `adminTableClasses`, `SortHeader` and `AdminTableFooter`.
- The page bar sits above and below the table.
- A Columns panel: core columns such as ID and name are always shown; each screen picks a useful default set, not only the core; "Reset to default"; the choice is kept per browser.
- Column names stay on top inside a box no taller than the screen.
- The identifying column and Actions stay pinned when the table scrolls sideways.
- Fixed column widths (`meta.width`, one flexible column), so nothing moves when rows arrive.
- Row actions in a fixed order: view, download, edit, delete. Rare or destructive ones go in a `Menu`, with delete last and red.

### Dates and times
`AdminDateTime` in `cms/shared/admin-date-time/` for every time on a screen; `formatAdminDateTime` / `formatAdminDateTimeFull` (`utils/date-time.utils.ts`) where only text fits, such as a tooltip.
- One format in the viewer's local time: "Today, 14:05", "Yesterday, 09:12", "3 Dec, 12:47", the year only when it is not this year. Weekday, seconds and zone on hover.
- A time without an offset is read as local time; pass `zoneless="utc"` only for an endpoint that sends UTC (registration codes).

### Count tiles
`StatusTiles` in `cms/shared/status-tiles/`.
- Read-only counts of everything the person can see (not the filtered list), with an "Other" tile so they always add up, and the applied status outlined. Filtering stays with the filter card.
- The header count shows the total and folds the tiles away and back (`PageHeader` `badgeToggle`). They start folded, and an opened screen stays open per browser.

### Empty, loading and error states
- **Empty:** `EmptyState` (with an optional `action`) in `shared/common/` says why the list is empty and, when it helps, offers the next step.
- **Loading:** a `Skeleton` in the shape of the content it replaces, not a page-centre spinner, and only on the first load. On a reload (Refresh, Apply Filters, a change saved elsewhere), the current content stays visible with no overlay, and only the Refresh button shows a spinner, when the person pressed it.
- **No early numbers:** never show a count, percentage or verdict before its data has loaded (no "0" in a header badge, no "All clear"). Show a placeholder instead (`PageHeader` `badgeLoading`). Placeholders keep the loaded layout: the same tiles, column widths and page bars, so nothing jumps when the data arrives.
- **Errors:** errors from requests go through `showErrorNotification`.

### Trees and drag and drop
For page sections and asset folders:
- A drop between rows lands beside them, at their level. A drop between top-level rows means the top level, so no separate "top level" target is needed.
- A line shows where the drop lands.
- Dragging is a shortcut only: every move can also be done from a menu.

### Edit-in-place
`AdminShell` with an `aside` and `InspectorLayout` (the page editor is the reference). Also:
- `DecisionDialog` when the server asks before it writes;
- `LockedField`, `FieldLabelWithTooltip`, `collapsible-section`, `locale-tabs`.

### Motion and icons
- **Motion** only shows a change of place or state (a fold opening, tiles revealed). It is short (about 200-350 ms), and there is none with reduced motion.
- **Icons** come from `@tabler/icons-react` only.

## Do's and Don'ts

### Do:
- **Do** start from the real data and the task the user comes to do. Give every state a visible place (loading, empty, error, and the data's own states).
- **Do** look at the real page in light and dark, on a laptop and at phone width, and next to a neighbouring admin screen, before calling it done.

### Don't:
Common mistakes in admin screens; check for them before finishing.
- **Don't** stack boxes (title, tools, summary, filters) that push content below the first screen.
- **Don't** add stat cards other than the shared `StatusTiles`, cards inside cards, eyebrow labels, gradient text or decorative motion.
- **Don't** let content jump while loading: no placeholders with a different number of items or other column widths than the loaded screen.
- **Don't** make a list control (rows per page) reachable only by scrolling to the bottom, or add a second filter toggle next to the shared Filters button.
- **Don't** build filters differently from the shared filter card: no segmented buttons, chips, filters that apply on every change, buttons squeezed onto the line of the fields, or fields without a visible label.
- **Don't** start an expanded row's details at the cell edge or under the icon. They start where the row's text starts (past its icon and indent).
- **Don't** add a second style of something shared: another back link, a raw `Modal`, a one-off table or empty message.
- **Don't** set `comboboxProps` or `popoverProps` that undo the docked dropdowns (offset, width) without a reason.
- **Don't** use hex colours, `style={{}}` for spacing or colour, colour as the only sign of a state, or new UI or icon libraries.
- **Don't** repeat the same sentence in a badge, a column and a title, or show technical values (ids, hashes, enum names) as the main text.
- **Don't** open a modal from a modal, or let a modal scroll.
- **Don't** check a layout at only one desktop width. Watch for fields that overflow, a page that scrolls sideways, and actions hidden on a phone.
- **Don't** show a relative time ("3 hours ago") without an exact time next to it or in a tooltip.
