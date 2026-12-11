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
A working tool: calm, dense where the data is dense, plain words. The look is Mantine's defaults; the identity lives in structure and wording, not decoration. `src/theme.ts` sets no colours, fonts or radii yet, so do not add any in a screen; a theme change is its own task. One look across all admin screens (rule 12.2): if a screen needs something a shared part cannot do, extend the shared part for everyone.

## Colors
- **Colour means state, nothing else:** red = error or destructive, yellow = waiting or warning, green = done, blue = information or the primary action, gray = off, neutral or secondary text.
- Always pair colour with a word or icon. No hex values in screens: use Mantine props (`c="dimmed"`, `color="red"`) or `var(--mantine-color-*)` in CSS modules.
- Light and dark: every colour in a CSS module goes through `light-dark(...)` or a Mantine variable that already switches; never a colour that only works on white.

## Typography
Mantine's system stack. The page title comes from `PageHeader` (an `h1` at `h2` size); sections use `Title order={2..4}` in order. Body `sm`, secondary `xs` with `c="dimmed"`. Numbers in table columns use tabular figures (CSS module). Monospace only for ids and code.

Case: sentence case for messages, descriptions and new labels. Existing names keep the wording the other screens already use, so they match everywhere: screen names in the menu (Title Case, from the screen registry) and the filter card ("Date From", "Date To", "Apply Filters"). Do not "fix" them on one screen.

## Layout
Spacing scale `xs` inside a control group, `sm` between related fields, `md` between blocks, `lg` to `xl` between page sections. Stack vertical blocks with `Stack gap="md"`. Filters, tabs and selection live in the URL (`nuqs`).

- **First screen:** at most two blocks (header, filters) sit above the first content row, and real content is visible without scrolling on a laptop screen. Count tiles are the one allowed extra block, and the header count folds them away.
- **Within reach:** a control people use while reading a list (rows per page, filters) sits where they already are, never only at the bottom of the list.
- **Full width:** list screens (`AdminPageContainer`) use the whole width of the screen, no cap and no centring, so a wide screen shows more columns instead of empty margins.
- **Every width, from phone up:** rows of fields and filter rows wrap; side-by-side fields stack; a wide table scrolls sideways inside its own card, never the whole page; nothing important is only reachable by hover.
- A modal never scrolls: widen it and use columns (on a phone it may go full screen).

## Elevation & Depth
Flat. One surface level: `Paper withBorder`. No shadows for decoration, no nested cards, no side-stripe borders.

## Shapes
Mantine default radius (`md`). Pills only for small controls such as badges.

## Components
Use the shared parts; do not copy them (paths under `src/app/components/`):
- `ModalWrapper` (`shared/common/CustomModal/`): every modal, with the standard header, footer and buttons.
- `PageHeader` with `back={{ label, href }}` (or `BackButton` from `shared/common/BackButton.tsx` where there is no `PageHeader`): the one back control, a subtle button with an arrow left of the page title, named after the list it returns to ("All users", "All apps", "All plugins").
- Dropdowns and date pickers: the admin shell applies `cms/admin-shell/admin-theme.ts`, so every Select, MultiSelect, Autocomplete, TagsInput and date picker opens docked flush under its input at its width, like the admin search. Participant pages are not affected.
- Tabs: Mantine `Tabs` with a 16 px icon on the left, a count `Badge` on the right where the tab is a list, the selected tab in the URL (`?tab=`), panels with `pt="md"` (Audit Logs, Plugin detail, Participant timeline).
- The filter card: `FilterCard` with `FilterActions` (`shared/common/FilterControls.tsx`) on every list screen. Every field has a visible label; the fields sit side by side and wrap (the search takes the free width, `flex: '1 1 280px'`); Apply Filters, Reset and Refresh sit on a line of their own at the right, so fields and buttons never share a half-filled line. Always shown, never behind a "Filters" button; Rows per page (10/20/50/100, default 20) is one of its fields. Changes wait as a draft until Apply Filters (dates and rows per page too), which stays disabled until something changed. Two similar filters say what each applies to ("Deleted tables", "Deleted rows"). Reference: Assets, Users.
- `EmptyState` (with an optional `action`) in `shared/common/`: says why the list is empty and, when it helps, offers the next step.
- Admin table: `AdminDataTable` in `cms/shared/admin-table/` for every paged list (built on `adminTableClasses`, `SortHeader`, `AdminTableFooter`). It gives the page bar above and below the table, a Columns panel (core columns such as ID and name are always shown; each screen picks a useful default set, not only the core; "Reset to default"; the choice is kept per browser), column names that stay on top inside a box no taller than the screen, the identifying column and Actions pinned when the table scrolls sideways, and fixed column widths (`meta.width`, one flexible column) so nothing moves when rows arrive. Row actions in the fixed order: view, download, edit, delete; rare or destructive ones in a `Menu`, delete last and red.
- Count tiles: `StatusTiles` in `cms/shared/status-tiles/`. Read-only counts of everything the person can see (not the filtered list), an "Other" tile so they always add up, the applied status outlined; filtering stays with the filter card. The header count shows the total and folds them away and back (`PageHeader` `badgeToggle`); they start folded, and an opened screen stays open per browser.
- Drag and drop in trees (page sections, asset folders): a drop between rows lands beside them, at their level; between top-level rows means the top level, so no separate "top level" target is needed. A line shows where the drop lands. Dragging is a shortcut only: every move can also be done from a menu.
- `AdminShell` with an `aside` and `InspectorLayout` for edit-in-place screens (page editor is the reference); `DecisionDialog` when the server asks before it writes; `LockedField`, `FieldLabelWithTooltip`, `collapsible-section`, `locale-tabs`.
- Buttons: one filled button for the main action of a screen or modal; others `default` or `subtle`; red only for destructive actions; icon-only buttons are `ActionIcon` with an `aria-label`.
- Forms: label above the field, required fields marked by Mantine's `withAsterisk`, help in `description`, the error under the field; no placeholder as the only label.
- Loading: a `Skeleton` in the shape of the content it replaces, not a page-centre spinner, and only on the first load. On a reload (Refresh, Apply Filters, a change saved elsewhere) the current content stays visible with no overlay, and only the Refresh button shows a spinner, when the person pressed it. A button that saves shows its own loader. Never show a count, percentage or verdict before its data has loaded (no "0" in a header badge, no "All clear"): show a placeholder instead (`PageHeader` `badgeLoading`). Placeholders keep the loaded layout: the same tiles, column widths and page bars, so nothing jumps when the data arrives.
- Motion only shows a change of place or state (a fold opening, tiles revealed), short (about 200-350 ms), and none with reduced motion.
- Errors from requests go through `showErrorNotification`; one green notification per successful action.
- Icons: `@tabler/icons-react` only.

## Do's
- Start from the real data and the task the user comes to do; give every state a visible place (loading, empty, error, and the data's own states).
- Look at the real page in light and dark, on a laptop and at phone width, and next to a neighbouring admin screen, before calling it done.

## Mistakes to avoid
Common mistakes in admin screens; check for them before finishing.
- A stack of boxes (title, tools, summary, filters) that pushes content below the first screen.
- Stat cards other than the shared `StatusTiles`, cards inside cards, eyebrow labels, gradient text, decorative motion.
- Content that jumps while loading: placeholders with a different number of items or other column widths than the loaded screen.
- Filters hidden behind a toggle button, or a list control (rows per page) reachable only by scrolling to the bottom.
- Filters built differently from the shared filter card (segmented buttons, chips, filters that apply on every change, buttons squeezed onto the line of the fields, a field without a visible label).
- An expanded row's details starting at the cell edge or under the icon instead of where the row's text starts (past its icon and indent).
- A second style of something shared: another back link, a raw `Modal`, a one-off table or empty message.
- `comboboxProps` or `popoverProps` that undo the docked dropdowns (offset, width) without a reason.
- Hex colours, `style={{}}` for spacing or colour, colour as the only sign of a state, new UI or icon libraries.
- The same sentence repeated in a badge, a column and a title; technical values (ids, hashes, enum names) as the main text.
- A modal opened from a modal; a modal that scrolls.
- A layout checked only at one desktop width: fields that overflow, a page that scrolls sideways, actions hidden on a phone.
- A relative time ("3 hours ago") with no exact time next to it or in a tooltip.
