# AGENTS.md

Before returning anything print in chat `❤️AGENTS.md` so that we know the rules are used

## Project Overview
SelfHelp Frontend is a Next.js App Router application for the SelfHelp CMS. It renders public CMS pages and provides an admin CMS for pages, sections, users, roles, groups, assets, actions, cache, audit, data, languages, scheduled jobs, and page versions.

Read `docs/developer/ssr-bff-architecture.md` first for current architecture. `docs/archive/architecture-legacy.md` is useful but partly historical.

## Architecture Snapshot
- Next.js App Router SSR/BFF frontend for a Symfony backend.
- JWT auth is managed through httpOnly cookies.
- React Query cache is seeded by SSR prefetch and hydrated on the client.
- Public pages use CMS-driven recursive section rendering.
- Dynamic style components are dispatched through `BasicStyle.tsx`.
- UI uses Mantine plus Tailwind dynamic CMS classes.
- Admin CMS is permission-aware and backed by endpoint permission metadata.
- Shared contracts are gradually moving through `@selfhelp/shared`.

## Source of Truth Priority
When sources conflict, use this priority order:
- Actual source code behavior.
- Current architecture docs, especially `docs/developer/ssr-bff-architecture.md`.
- Existing hooks, services, components, and providers.
- Type definitions and available checks.

If docs conflict with implementation, flag the conflict instead of assuming the docs are correct.

## Documentation Rules

These rules apply to every documentation change in active SelfHelp2 repositories. Copy this section unchanged across repository `AGENTS.md` files so agents get the same documentation contract without following a central link.

- Organize documentation by audience and purpose, not by implementation history: `docs/developer/` for technical architecture/workflow docs, `docs/user/` for non-technical feature/admin/operator guides, `docs/reference/` for exact contracts/tables/schemas/API details, `docs/cookbook/` for task recipes, `docs/operations/` for install/deploy/publish/runbooks, and `docs/archive/` for historical notes.
- Every docs root should have `docs/README.md` as the navigation entrypoint. Tiny repos may keep documentation in the root `README.md` until they need more than one doc. Preserve canonical exceptions such as backend `docs/plugins/` when moving files would break important links; add indexes/status notes first, migrate only after references are updated.
- New or substantially rewritten docs must begin with this metadata block: `Audience`, `Status`, `Applies to`, `Last verified`, `Source of truth`.
- Documentation filenames should use lowercase kebab-case, one `#` title, ASCII punctuation, no emoji headings, repo-relative links, concrete dates instead of "latest/current" when time-sensitive, and no local absolute paths.
- Write developer docs for engineers/technical operators with architecture, contracts, commands, and tradeoffs. Write user docs for non-technical users/operators as task-based steps with expected results and minimal implementation jargon.
- Update documentation in the same change when behavior changes affect user-visible behavior, API contracts, schemas/types, permissions/auth, database/migrations, config/env vars, build/deploy/publish flow, plugin capabilities, or testing commands.
- Do not expose secrets, tokens, private keys, database URLs, Mercure/JWT secrets, or real credentials in docs, examples, logs, or screenshots. Use redacted examples and documented env var names only.
- When docs conflict with runtime behavior, treat runtime behavior as source of truth, flag the stale doc, and update or archive it instead of copying the conflict.

## Style Documentation Rules

CMS styles are a cross-repo contract (backend field seeds + `@selfhelp/shared` types + the frontend/mobile renderers in `src/app/components/frontend/styles/`). The canonical reference lives in the **backend** repo at `docs/reference/styles/`: auth-flow styles have dedicated pages under `auth/`; atomic styles are documented as `## <style>` sections in their category page.

- When you **add a new style renderer**, add the matching auth page or category section and link the catalog row in backend `docs/reference/styles/index.md`.
- When you **change an existing style renderer** in a way that affects its fields, behaviour, modes, defaults, or field-content contract, update the matching backend auth page or category section in the same change.
- Keep the documented field list and behaviour aligned with the shared `I<Name>Style` type and the actual component; treat a style renderer change with no matching `docs/reference/styles/` update as an incomplete change during review.

## Engineering Principles
### Think Before Coding
- State assumptions explicitly.
- If multiple interpretations exist, present them briefly.
- Ask questions only when ambiguity materially affects implementation.
- Prefer the simplest explanation and simplest solution.
- Push back on unnecessary complexity.

### Simplicity First
- Implement only what was requested.
- Avoid premature abstractions.
- Prefer inline code over single-use helpers.
- Add configurability only when required.
- Add defensive handling only for realistic failure modes.
- Minimize moving parts.
- Ask: "Can this be simpler without losing correctness?"

### Surgical Changes
- Change only what is necessary.
- Match the surrounding style.
- Do not refactor unrelated code.
- Remove only code made unused by your changes.
- Mention unrelated issues separately instead of fixing them opportunistically.
- Every modified line should directly support the task.

### Goal-Driven Execution
- Establish clear verification criteria before changing code.
- For bug fixes: reproduce the issue, identify the minimal cause, implement the smallest reasonable fix, verify the fix, and stop.
- For features: define success criteria, implement minimally, verify behavior, and stop.
- Prefer concrete verification over assumptions.

## Release and Compatibility Rules
- Current package version is pre-1.0.0. Until version 1.0.0 is released, backward compatibility is not required by default.
- Pre-1.0.0 breaking changes are allowed when they simplify the architecture, remove stale contracts, or align frontend behavior with backend/shared contracts.
- Even before 1.0.0, document contract impact and coordinate changes that affect Symfony APIs, `@selfhelp/shared`, mobile clients, persisted CMS content, or public URLs.
- After version 1.0.0, preserve backward compatibility unless explicitly told otherwise.
- Post-1.0.0 breaking changes require explicit approval and migration notes.
- **Frontend ⇄ backend version pinning (always check on coupled changes).** When a frontend feature starts depending on a backend feature (a new / changed / removed `/cms-api` endpoint, response field, permission, or behavior), update the version contract in the SAME change: raise `release-manifest.json` → `supports.core` here to the first backend (`core`) version that ships it, AND raise the backend's `release-manifest.json` → `supports.frontend` to this frontend version. These two SemVer ranges are the bidirectional gate the registry resolver (`sh2-plugin-registry/scripts/resolve-core-candidate.mjs`) uses to refuse an incompatible frontend+backend release; `@selfhelp/shared` only catches typed response-shape drift, not version pairing. Keep the backend's `docs/developer/cross-repo-compatibility-matrix.md` "Current floor" note in sync, and re-check both `supports.*` floors before finishing any change that touches the frontend↔backend contract.

## Tech Stack
- Next.js 16 App Router, React 19, TypeScript strict mode.
- Mantine 9 is the primary UI library.
- Tailwind CSS 4 is used for utility styling and dynamic CMS classes.
- TanStack React Query 5 handles server state and SSR hydration.
- Zustand handles small client-only state.
- Refine is used narrowly for auth/routing/admin resources.
- Axios talks to the Next.js BFF at `/api`.
- npm is the active package manager (`package-lock.json`, `packageManager: npm@11.12.1`).

## Repository Structure
- `src/app`: App Router routes, layouts, BFF routes, public slug route, admin routes.
- `src/app/api`: Next.js BFF routes. Catch-all proxy is `src/app/api/[...path]/route.ts`.
- `src/app/components/cms`: Admin CMS components by feature.
- `src/app/components/frontend`: Public rendering components, layout, and dynamic style components.
- `src/app/components/shared`: Shared auth, common UI, mentions, and links.
- `src/api`: Browser API clients. Use domain files and `permissionAwareApiClient`.
- `src/hooks`: React Query hooks and mutation hooks.
- `src/config`: API, routes, cookies, React Query, server-only config, debug config.
- `src/providers`: Server/client providers, QueryClient factory, Refine auth provider.
- `src/types`: Request/response/style/auth/navigation types.
- `src/utils`: Sanitization, auth cookies, permissions, navigation, debug, mutation errors.
- `src/shared`: Bridge re-exports from `@selfhelp/shared`.

## Architecture Rules
- Default to Server Components. Add `'use client'` only for state, effects, browser APIs, events, Mantine components requiring client-side interactivity, Refine, React Query, or other client-only hooks.
- Browser API traffic must go through `/api/*`; do not call Symfony directly from browser code.
- Server Components use helpers in `src/app/_lib/server-fetch.ts` to call Symfony directly.
- JWTs are stored only in httpOnly cookies managed by the BFF.
- Public pages are fetched by keyword, not by id.
- Admin page/section editing is id-driven where backend contracts require ids.
- React Query owns server data. Zustand owns client-only UI state. nuqs owns URL state. Cookies own SSR-visible preferences such as language, preview mode, and color scheme.
- Refine is used for auth provider, router provider, and admin resources; do not replace admin UI with generic Refine CRUD without a clear reason.

## Server vs Client Boundary Rules
- Prefer Server Components by default.
- Do not convert Server Components to Client Components unless required.
- Avoid moving data fetching into client components without a clear reason.
- Keep the SSR-first public page architecture intact.
- Do not introduce client-side fetching for data already available during SSR.
- Be careful with hydration mismatches from random values, `Date` usage, `window` or `document` access, locale-sensitive rendering, and other non-deterministic output.
- Keep server-only utilities, secrets, Symfony internal URLs, and `src/config/server.config.ts` out of client bundles.

## Rendering Verification Rules
- Verify both server-rendered first paint and hydrated client behavior when changing routes, layouts, providers, CMS rendering, data fetching, or auth gates.
- Server rendering should stay fast, visible, and useful before hydration; do not regress SSR prefetch, metadata, header/footer rendering, or public page visibility.
- Hydrated client behavior should remain highly responsive for language switching, preview mode, admin editing, forms, mutations, drag/drop, and navigation.
- Avoid duplicate SSR and client network requests; React Query hydration keys must match the client hooks that consume prefetched data.
- Check loading, empty, and error states on both initial server render and client-side transitions.
- Keep watching for hydration mismatches from client-only APIs, random values, dates, locale-sensitive formatting, or non-deterministic render output.
- For public rendering changes, verify page content appears on first paint and remains interactive after hydration.
- For admin rendering changes, verify SSR prefetch and permission gates do not create a blank shell, stale permissions, or sluggish editing flows.

## Rendering Strategy Rules
- SelfHelp uses a hybrid SSR-first rendering model, not pure SSR and not pure CSR.
- Public CMS routes must stay SSR-first: resolve language, preview mode, metadata, navigation, and page content on the server when possible.
- Keep `src/app/[[...slug]]/layout.tsx` and `src/app/[[...slug]]/page.tsx` as Server Components unless there is explicit approval to change the rendering model.
- Use Client Components for interactive islands: forms, auth widgets, language/theme controls, preview controls, drag/drop, rich editors, Refine, Zustand, React Query hooks, and browser APIs.
- Do not move SSR-prefetched data into client-only fetching unless there is a clear reason.
- Server Components should use `src/app/_lib/server-fetch.ts`; browser code should use `/api` through existing API clients.
- React Query query keys used by SSR prefetch and client hooks must match exactly.
- Public CMS style components with hooks or browser APIs must stay behind a client boundary.
- Admin screens may be client-heavy, but admin auth gating and shared prefetch should remain server-side.
- Treat interactive CMS/admin widgets as islands inside server-rendered shells; do not rewrite the app around a new islands framework.

## BFF Rules
- The Next.js BFF is the security boundary for browser API traffic.
- Browser API code must use `/api/*`; do not bypass the existing proxy/auth flows.
- Browser code may use the public backend base URL only for assets when existing utilities already do so.
- Cookie management, auth refresh, CSRF handling, proxying, token stripping, impersonation routing, and streaming auth events belong in the BFF layer.
- Keep auth logic centralized in the BFF routes, `src/proxy.ts`, `src/api/base.api.ts`, and `src/providers/auth.provider.ts`.

## React Query Rules
- Prefer SSR prefetch plus hydration for CMS/admin data where the existing architecture already does this.
- Avoid duplicate fetching between Server Components and client hooks.
- Reuse existing query keys and cache tiers from `REACT_QUERY_CONFIG`.
- React Query keys that are shared across a reader/writer boundary — a hook reads a key and a *different* hook or component invalidates it — must come from `REACT_QUERY_CONFIG.QUERY_KEYS`, so a writer's invalidation key can never drift from the reader's key. This covers the page list, public page content (`PAGE_BY_KEYWORD*`), page sections/fields, page versions, unpublished changes, and the admin section utility caches (`ADMIN_SECTIONS_*`, `SECTION_DETAILS`). Do not invalidate ad-hoc literals (e.g. a camelCase `['adminPages']` when the read hook uses `['admin-pages']`); if a shared key is missing from the registry, add it there first and reference it from both sides. Keys defined and invalidated inside a single hook may stay local, but promote them to the registry the moment a second file needs them.
- After a mutation, prefer a single `invalidateQueries` per affected registry key — it already refetches active observers. Do not stack `invalidateQueries` + `refetchQueries` + `removeQueries` for the same key "to be safe"; that discards freshly fetched data and causes loading flashes.
- The global default is `refetchOnMount: false` (`REACT_QUERY_CONFIG.DEFAULT_OPTIONS`), so an invalidation made while its reader is **not mounted** is ignored the next time the reader mounts: the screen shows the old data until a reload. A reader whose key another screen or hook invalidates (the group and role lists and pickers with their member counts, section details with their pickers, scheduled jobs, data rows) sets `refetchOnMount: refetchOnMountWhenInvalidated` (exported from `react-query.config.ts`), and writers invalidate the registry **root** (`GROUPS_ALL`, `ROLES_ALL`, `ASSETS_ALL`, `SECTION_DETAILS_ALL`, …) so every variant of the key goes stale. Prove it with a test next to the hook; see `src/hooks/__tests__/refetchOnMountWhenInvalidated.test.tsx`.
- Avoid `useEffect` data fetching when React Query or Server Components already own the data.
- Use optimistic updates only where existing flows already support them safely.
- Prefer targeted invalidation over refetch-all patterns.
- Check `staleTime` and `gcTime` implications before changing caching behavior.

## Performance Rules
- Be careful with recursive CMS rendering and deeply nested sections.
- Avoid unnecessary client boundaries in large render trees.
- Avoid creating new object/function props unnecessarily in heavily repeated CMS components.
- Prefer server rendering for expensive data preparation.
- Lazy-load heavy admin-only components where appropriate.
- Check bundle impact before adding dependencies.
- Preserve streaming, Suspense, SSR prefetch, and hydration behavior where already implemented.

## Admin vs Public Rules
- Keep public frontend rendering logic separate from admin CMS logic.
- Avoid importing heavy admin dependencies into public rendering paths.
- Public pages prioritize SSR/render performance and hydration stability.
- Admin pages prioritize editing workflows, permissions, and reliable mutation behavior.

## CMS Rendering Rules
- Preserve recursive section rendering behavior unless intentionally changing frontend rendering.
- Preserve field extraction, interpolation, condition, and localization behavior.
- Do not change dynamic style registration casually.
- Keep frontend style registration aligned with backend style definitions and `@selfhelp/shared` where applicable.
- **CMS naming conventions (cross-repo contract — keep all four repos in lockstep).** These three identifier kinds each have ONE casing. They are shared by the backend `styles` / `fields` / `fieldType` seeds + DB, `@selfhelp/shared` (`STYLE_REGISTRY`, the `I<Name>Style` field interfaces), the frontend `BasicStyle` dispatcher + `FieldRenderer`, and the mobile renderers, so a rename in one place must land in every repo at once.
  - **Style names → `kebab-case`.** The `style_name` (the `BasicStyle`/registry dispatcher key) must be lowercase kebab-case (e.g. `reset-password`, `two-factor-auth`, `no-access`, `not-found`, `ref-container`, `entry-table`, `entry-list`, `entry-record`, `entry-record-delete`), never camelCase (`resetPassword`) or snake_case. Sections reference styles by `id_styles` (FK), not by the name string, so renaming a style name is a metadata change, not a content migration — but the dispatcher key must keep matching the backend `style_name`. New styles must be registered kebab-case from the start. (This is *only* the style-name string; TypeScript identifiers built from it — the `ResetPasswordStyle` component, the `AuthApi.resetPassword()` method — stay valid camelCase JS.)
  - **Field names → `snake_case`.** A `fields.name` / style field key (e.g. `own_entries_only`, `data_table`, `color`, `web_variant`, `mobile_keyboard_type`) must be lowercase snake_case, matching the JSON content keys the renderer reads. Unprefixed property fields apply to both platforms; only `web_` / `mobile_` mark platform-specific fields. The reserved collision exceptions are `shared_height`, `shared_width`, and `shared_icon`. Do not introduce camelCase or library-prefixed names such as `mantine_*`.
  - **Field types → `kebab-case`** (`fieldType.name`, e.g. `markdown-inline`, `select-group`, `color-picker`, `html-tag`). Keep new field types renderer-neutral and kebab-case.
- Be careful with dynamic Tailwind class generation, mobile class prefixing, and HTML sanitization.
- **CMS Tailwind CSS (`css` / `css_mobile`).** The `css` and `css_mobile` properties of a section (flat on the section node) are applied at render time — Tailwind cannot see DB content during build, so classes must be registered explicitly.
  - **Web (`css`):** `src/globals.css` registers two Tailwind v4 sources: `src/config/cms-tailwind-classes.json`, an exact class-only snapshot of the backend dropdown catalogue, and `@source "../examples/**/*.json"` for importable bundles/section examples (`examples/cms-in-cms/*.bundle.json`, `examples/sections/*.json`, `examples/pages/*.bundle.json`, etc.). Do not add broad `@source inline(...)` Cartesian products: they can generate hundreds of thousands of candidates and exhaust production builds. When the backend catalogue changes, run `npm run sync:cms-css` here, then `npm run audit:cms-css`. Free-typed classes are supported only when present in the catalogue, an importable example, or statically visible frontend source.
  - **Mobile (`css_mobile`):** uses the Uniwind allow-list from `@selfhelp/shared` (`classifyClass`). Only `px-md`, `py-lg`, `gap-sm`, etc. — not raw Tailwind. Validate with `node scripts/validate-ai-examples.mjs` / `classifyClassString`.
  - **Dropdown catalogue:** `useCssClasses` loads `GET /frontend/css-classes` from the backend asset `public/assets/tailwind-classes.json` (generated by `sh-selfhelp_backend/scripts/generate-css-classes.js`). After changing it, run the backend generator, run `npm run sync:cms-css` in this repo to refresh `src/config/cms-tailwind-classes.json`, restart Symfony if needed, then hard-refresh the admin CMS (React Query caches `css-classes` with a long stale time).
  - **Do not** reintroduce `src/utils/css-safelist.ts` or `tailwind.config.ts` `safelist` — Tailwind v4 moved safelisting into CSS (`@source` / `@source inline`).
- Unknown or unsupported CMS styles should continue to render through the existing `UnknownStyle` path.

## Navigation System Rules

Navigation is a cross-repo contract: the backend `GET /navigation` payload (menus `web_header` / `web_footer` / `mobile_drawer` / `mobile_bottom_tabs` + `settings` + `branding`) is typed in `@selfhelp/shared` and rendered here. Backend reference: `sh-selfhelp_backend/docs/developer/29-navigation-menu-builder.md`.

- **Loading:** `useAppNavigation` is the single navigation source (React Query; SSR-seeded, Mercure/refresh aware). Never fetch or reshape the payload ad hoc; consume `navigation.menus[key]`, `navigation.branding`, `navigation.settings`.
- **Header rendering:** `WebsiteHeaderLayout` + `WebsiteHeaderRenderer` render `web_header` by `preset` (`simple` | `dropdown` | `mega-menu` | `tabs` | `double-dropdown` | `double-mega-menu`). Double presets split root items by `layer` (`'top'` utility row vs main row) via the shared `headerLayers` helpers; single presets merge them. Items support three levels — grandchildren render as indented sub-links inside dropdown/mega panels (`SubLinkList`); `item.description` renders in dropdown rows and mega cells. Respect `max_depth` via the shared `clampMenuItemsAtDepth`; never hand-roll depth logic.
- **Branding:** `HeaderBrand` renders the configured logo (`branding.logo_url` via `getAssetUrl`, link to `branding.link_url`, fallback text + home). Do not hardcode brand text/logo in headers.
- **Child-page navigation (branch nav):** pages with menu children use the shared `branchNav` helpers to resolve the effective mode (item override → menu default): `sidebar` | `pills` | `none`, plus `show_breadcrumbs` and the `show_pager` toggles (menu default + per-item override) for the prev/next pager cards. The renderers live under `src/app/components/frontend/layout/branch-nav/`.
- **Admin builder:** `src/app/components/cms/navigation/` (`NavigationBuilderPage`, items list + dnd, item modals, settings panel, export/import panel, structural preview). Menu writes go through `AdminNavigationApi` and must patch the overview cache (`patchNavigationOverview`) + schedule the public refresh (`schedulePublicNavigationRefresh`).
- **Admin navbar:** `AdminNavbar` groups pages by menu membership using `useAdminNavigationPreview(menuKey)`; every link id is namespaced (`web_header:31`, `system:login`, `nav:users`) — keep ids namespaced to avoid React key collisions.
- **Live preview parity:** `LivePreviewWebPane` must render the real `WebsiteHeaderLayout` (same presets, branding, headless handling) — never a simplified copy. The mobile preview pane relies on menu data being available to the preview token (backend `MobilePreviewAccessGuard` allows `navigation_get_v1`).
- **Bundles/examples:** navigation example bundles live in `examples/navigation/` (canonical; backend mirrors under `tests/fixtures/examples/`). Update `menu-demo.bundle.json` in both repos when the bundle contract changes.

## Accessibility Rules
- Treat accessibility as a default requirement for all public and admin UI work, not as an optional follow-up.
- Prefer semantic HTML first; use the correct native element before adding ARIA roles or custom keyboard behavior.
- Every interactive control must have an accessible name through visible text, `aria-label`, `aria-labelledby`, or an equivalent native label.
- Inputs, selects, textareas, switches, radios, checkboxes, and comboboxes must have programmatic labels and associate validation/help text with `aria-describedby` when needed.
- Icon-only buttons and action-only controls must include explicit accessible labels.
- Preserve full keyboard support: logical tab order, visible focus states, no keyboard traps, and Enter/Space behavior that matches the control type.
- Do not use clickable `div` or `span` elements when a `button`, `a`, `input`, or other semantic element is appropriate.
- Use `a`/`Link` for navigation and `button` for in-place actions; do not mix their behavior.
- Keep headings hierarchical and meaningful so screen-reader navigation reflects the page structure.
- Images must use meaningful `alt` text when informative and empty `alt=""` when purely decorative.
- Audio, video, and animation features must avoid inaccessible autoplay behavior and must not hide essential content behind motion alone.
- Respect reduced-motion preferences for non-essential animation and avoid interactions that depend on drag-only, hover-only, color-only, or pointer-only input.
- Ensure status, loading, validation, and error messages are announced appropriately with semantic markup or ARIA live regions when the change is not otherwise obvious.
- Modals, drawers, menus, popovers, and drag/drop tooling must manage focus correctly when opened, used, and closed.
- Do not hide critical text in placeholders alone; placeholders are supplementary, not labels.
- Maintain sufficient color contrast and do not rely on color alone to communicate state, meaning, or validation.
- Keep touch targets reasonably large and spaced for users with limited precision.
- Sanitize and render CMS HTML in ways that preserve accessibility semantics instead of stripping necessary structure without a reason.
- When using Mantine, prefer its accessible primitives and preserve their labeling, focus, and keyboard patterns when customizing.
- For custom composite widgets, follow established WAI-ARIA authoring patterns only when native elements cannot satisfy the requirement.
- Verify accessibility on both SSR first paint and hydrated client behavior so labels, focus management, and announcements remain correct after hydration.

## Coding Style
- Add the two-line MPL-2.0 SPDX header to TS/TSX/JS files.
- Use TypeScript. Prefer precise types and interfaces; avoid adding new `any`.
- Existing convention: interfaces start with `I`, types start with `T`.
- Components are usually PascalCase files inside kebab-case feature folders, with `index.ts` exports where already used.
- Prefer small, focused components in separate files when practical.
- Extract reusable UI, hooks, and helpers when the same behavior is needed in more than one place, but keep one-off code local until reuse is real.
- Use functional React components and hooks.
- Use Mantine components first, Tailwind for layout/utilities/dynamic CMS classes, and CSS modules for component-specific custom CSS.
- Keep imports consistent with nearby files. The code mostly uses relative imports; confirm aliases before introducing `@/...`.
- Use `@tabler/icons-react` for icons because that is the installed icon set.

## Linting Rules (mandatory)
Linting is mandatory whenever code is changed. ESLint uses the flat config in `eslint.config.mjs` (type-aware: `projectService` + `tseslint.parser`) layered on top of `eslint-config-next`.

- Layer rules (`selfhelp/layers/*` in `eslint.config.mjs`, workspace rule 1.4c): no `fetch` / default `axios` outside `src/api/` (the BFF doors `src/app/api/**`, `src/app/_lib/**`, `src/config/server.config.ts` excepted); `src/api/`, `src/utils/` and `src/types/` import no `app/components`. Named `AxiosError` / `isAxiosError` and type imports from axios stay allowed. Today's The exception list is empty (F576 done); never add one, fix the break instead. Details: `docs/developer/architecture-layers.md`.
- After changing any TypeScript / JavaScript / React / Next.js code, run `npm run lint` (and `npm run lint:fix` for the safe autofixes). Type-aware rules also require `npm run tsc` to pass.
- If lint fails on code you touched, fix it before finishing. Do not hand back work with new lint errors you introduced.
- All lint fixes must be behavior-preserving. Never change functionality, control flow, return values, async ordering, side effects, or public/runtime contracts only to satisfy a lint rule. If "fix the lint" and "don't change behavior" conflict, preserving behavior wins.
- Unused imports are not allowed (`unused-imports/no-unused-imports`). Remove them.
- Unused variables/arguments are not allowed unless intentionally prefixed with `_` (`unused-imports/no-unused-vars` with `^_` ignore patterns). Prefer `_`-prefixing params, destructured rebindings, and hook results you must keep calling; drop genuinely dead, side-effect-free locals/imports.
- Explicit `any` is forbidden and enforced as an error (`@typescript-eslint/no-explicit-any`); do not add new `any`. Replace it with a precise type, an existing project type, generics, or `unknown` only when that does not change runtime behavior — never as a quick fix. A narrow, documented `// eslint-disable-next-line` exception is allowed only when correct typing is infeasible (the lone current exception lives in `src/types/common/styles.types.ts`).
- Unhandled/floating promises are not allowed (`@typescript-eslint/no-floating-promises`, `@typescript-eslint/no-misused-promises`). Mark intentionally unawaited promises with `void`; only add `await` when it does not change execution order.
- Also enforced: `consistent-return`, `no-unreachable`, `no-duplicate-imports`, `no-debugger`, and `consistent-type-imports`. `no-console` allows only `console.warn`/`console.error`; other `console.*` is a (non-blocking) warning — do not add new ones.
- Do not disable ESLint rules globally or add broad file-level disables to hide problems. If a rule genuinely cannot be satisfied without risking behavior, use a single-line `// eslint-disable-next-line <rule> -- <reason>` with a clear justification, keep it minimal, and report it.
- The final response for a change must mention the lint/tsc/test commands run and their result.
- CI enforces this gate as blocking: `npm run lint -- --max-warnings=0`, the TypeScript check, and `npm test` must pass on every PR/push to `main` (`plugin-runtime-check.yml` runs headers/tsc/lint/build; `frontend-tests.yml` runs the Vitest suite) and again before any tagged Docker publish/GitHub release (`frontend-release.yml`, `publish-verify.yml`). Generated output (`coverage/**`, `.next/**`, `dist/**`, `test-results/**`, `playwright-report/**`) is ignored by the flat config so `--max-warnings=0` is deterministic. Never merge or release on a red gate, and do not weaken these workflows to go green.

## Admin UI Consistency Rules
- **Use the `impeccable` skill for every admin screen.** Before building,
  redesigning, critiquing or polishing an admin or plugin admin screen,
  read `.agents/skills/impeccable/SKILL.md` and follow it, whatever agent
  you are (it is a plain Agent Skills folder; `.claude/skills/impeccable/`
  only points Claude Code to it). It follows `PRODUCT.md` (who uses the
  admin) and `DESIGN.md` (the admin look: Mantine tokens, the shared
  parts, layout rules, mistakes to avoid) in the repository root; keep
  those two files true. Its launcher is installed (live mode, context,
  detector); its hooks are left off on purpose (see
  `.agents/skills/impeccable/NOTICE.md`); do not turn them on without
  reading them and asking. Where the skill and the
  rules in this file disagree, this file wins. How it fits together:
  `docs/developer/admin-ui-design-context.md`.
- **The admin has one look** (workspace `concepts/rules.md`, rule 12.2).
  Build every admin screen from the shared parts and add no second
  style of something that exists: `ModalWrapper` for modals;
  `PageHeader`, the filter card with `FilterActions`, the admin table
  (`adminTableClasses`, `SortHeader`, `AdminTableFooter`) and
  `EmptyState` for list screens; the same row action icons in the same
  order (view, download, edit, delete), with the same sizes and
  variants as the neighbouring screens.
- If a screen needs something a shared part cannot do, extend the
  shared part so every screen gets it; do not style a one-off copy.
- Before finishing a UI change, open a neighbouring admin screen and
  compare buttons, spacing, headers and wording.

## Modal Rules
- **Always use the shared `ModalWrapper`** from
  `src/app/components/shared/common/CustomModal/CustomModal.tsx` for
  every modal in the admin UI. Do not build new modals on top of raw
  `Mantine.Modal` — `ModalWrapper` already wires the standard header,
  scrollable body, save/update/delete/cancel buttons, loading state,
  and styling.
- If you need a fully custom footer, pass a `customActions` slot to
  `ModalWrapper`; do not fall back to a raw Modal just because of one
  button.
- Confirmation/destructive dialogs (purge, force delete) use
  `ModalWrapper` with `onDelete` + the `deleteLabel` prop and a red
  alert in the body — see `PluginsPage` purge modal and
  `DeleteUserModal` for the canonical patterns.
- **A modal does not scroll** (workspace `concepts/rules.md`, rule 12.1).
  Make it wider and put fields side by side in grouped columns before
  letting the body scroll. If a list inside can grow without limit
  (files, rows), only that list scrolls in a fixed-height area; the
  fields and the buttons stay in view.
- Form modals (Add/Edit) use `onSave`/`onUpdate` and pass
  `isLoading={mutation.isPending}` so the primary button shows the
  loader during submission.

## Plugin Registry Rules
- The host ships with `humdek-public` (https://humdek-unibe-ch.github.io/sh2-plugin-registry/)
  as the seeded default plugin source. The UI marks it with a lock
  icon, hides destructive actions, and only allows toggling the
  `Enabled` switch.
- Treat `IAdminPluginSource.isSystem === true` as the only signal a
  source row is host-managed; never hard-code the `humdek-public`
  name in UI logic — additional system sources may be added later.
- When the user opens `Admin → Plugins → Available`, the host calls
  `/cms-api/v1/admin/plugins/available`. That endpoint walks every
  enabled `PluginSource` server-side, so no extra logic is needed
  client-side beyond rendering the `AvailablePluginsPanel`.

## Type Safety Rules
- Prefer narrowing and explicit typing over assertions.
- Avoid introducing `any`, double-casts, or unsafe non-null assertions.
- Reuse shared types from `@selfhelp/shared` where possible.
- Keep API response and request types aligned with backend schemas.
- Do not create nearly identical interfaces until existing types have been checked.

## Existing Patterns First
Before creating new hooks, API clients, providers, Zustand stores, utilities, query keys, layout wrappers, form abstractions, table abstractions, or CMS style systems, inspect whether the repository already has an established implementation pattern.

## Modernization Rules
- Do not rewrite existing patterns only for architectural purity.
- Do not replace working hooks, services, components, or providers with new abstractions without a clear reason.
- Prefer consistency with nearby code over introducing newer trends.
- Large refactors require explicit approval.

## AI Agent Rules
- Inspect current code before changing anything. Prefer source over stale docs.
- Keep changes small and focused.
- Check whether a component, hook, API method, type, or utility already exists before creating one.
- Do not duplicate logic across folders.
- Do not introduce new dependencies without a clear reason.
- Do not change public API contracts without documenting impact.
- Never commit, push, or stage changes unless explicitly asked.
- Do not run `npm run dev` if a dev server is already running.
- Do not expose `.env` values, tokens, cookies, or secrets.

## Multi-Repository Changes
- When implementing features that affect multiple repositories, read the `AGENTS.md` of every affected repository.
- Follow repository-specific rules even when they differ.
- Keep changes isolated to the repository being modified.
- Do not apply conventions from one repository to another unless explicitly documented.
## Multi-Repository Changes

- When implementing features that affect multiple repositories, read the `AGENTS.md` of every affected repository.
- Follow repository-specific rules even when they differ.
- Keep changes isolated to the repository being modified.
- Do not apply conventions from one repository to another unless explicitly documented.

### Repository roles

Plugin-related work may affect:

- This repository.
- Symfony backend repository: `sh-selfhelp_backend`.
- Shared package repository: `sh-selfhelp_shared`.
- Expo mobile app repository: `sh-selfhelp_mobile`.
- Affected plugin repositories, usually under a local `plugins/` workspace directory.

Repository locations are environment-specific.

Do not assume absolute paths such as `D:\...`.

Discover repositories from:

- the current workspace
- sibling directories
- explicitly provided user paths
- local developer configuration files

### Canonical multi-repo rule

The canonical Multi-Repository AGENTS.md Rule lives in the backend repository at:

```text
docs/plugins/multi-repo-agents-md.md
```

If the backend repository is available, read that document before making plugin-related multi-repository changes.

If it is not available, continue with the rules in this `AGENTS.md` and clearly state that the canonical multi-repo document was not found.

### Required-before-coding checklist

- [ ] Identify all repositories affected by role.
- [ ] Locate each repository in the current environment.
- [ ] Read `AGENTS.md` in each affected repository.
- [ ] Read the canonical multi-repo rule if available.
- [ ] Summarize relevant rules per repository.
- [ ] Confirm planned file changes per repository.
- [ ] Apply changes repo-by-repo.
- [ ] Run validation commands from the matching repository.
- [ ] Do not mix backend, frontend, shared, mobile, and plugin rules.

## Plugin Ecosystem Rules (frontend side)

This repo hosts the runtime + admin UI for the SelfHelp plugin ecosystem. Plugins ship signed ESM runtime bundles plus optional stylesheets; `PluginRuntime` loads their manifest-provided URLs at boot. The host does not install plugin npm packages or rebuild when a plugin is published.

### Extension points only

The frontend dispatcher must remain extensible without being patched per plugin:

- The style registry of `@selfhelp/shared/registry` (`BASE_STYLE_REGISTRY` for core styles plus `extendStyleRegistry`) is the runtime-extensible style catalog. Adding a plugin style means the plugin calls `extendStyleRegistry(...)` from `@selfhelp/shared/plugin-sdk` at registration time, not by editing this repo.
- `src/app/components/frontend/styles/BasicStyle.tsx` is a dispatcher seeded with core styles and a `styleImpls` map populated by `PluginRuntime`. Do not hardcode plugin styles in the switch.
- Plugin admin pages mount under `/admin/plugins-host/{pluginId}/...` through a dynamic admin route shell. Do not introduce static admin pages for plugin features.
- The host's Plugins admin lives under `/admin/plugins` and `/admin/plugins/{pluginId}` and is part of this repo (not contributed by any plugin).

### No polling in plugin-related UI

Plugin operation progress, dashboards, chat, notifications, collaborative editing, file uploads, and job progress must subscribe to Mercure topics via the new `usePluginRealtime(pluginId, topic, topicParams)` hook exposed by `@selfhelp/shared/plugin-sdk`. Polling for these signals is forbidden. Polling is allowed only for:

- Initial bootstrap (one-shot manifest fetch + lookup fetch).
- Emergency compatibility mode when Mercure is explicitly disabled per-instance.

The `plugin-runtime-check.yml` GitHub Actions workflow flags new polling code paths.

### Plugin runtime files

- `src/app/components/frontend/plugin-runtime/PluginRuntime.ts` — runtime that imports each enabled plugin's `frontendRuntimeUrl` and calls its exported `register(api)`. Records `versionWarnings` for API incompatibility, missing URLs/register exports, import failures, registration mismatch, and registration errors.
- `src/app/components/frontend/plugin-runtime/PluginsProvider.tsx` — context provider that exposes `IPluginApi` to plugin components and tracks feature flags + manifest. Also exposes `usePluginVersionWarnings()` for the banner.
- `src/app/components/cms/plugins/plugin-version-mismatch-banner/PluginVersionMismatchBanner.tsx` — admin-visible alert that surfaces the runtime warnings on `/admin/plugins`. The mobile counterpart lives at `components/plugin-runtime/PluginVersionMismatchBanner.tsx` in the mobile repo.
- `src/app/admin/plugins/page.tsx` and `src/app/admin/plugins/[pluginId]/page.tsx` — host Plugins admin (overview + detail tabs).
- `src/app/admin/plugins-host/[pluginId]/[slug]/page.tsx` — dynamic shell that mounts plugin-supplied admin React subtrees.
- `src/app/api/plugins/events/route.ts` — BFF SSE proxy that multiplexes the user's plugin Mercure topics over one same-origin connection.
- `scripts/plugins-sync.mjs` — fetches `GET /cms-api/v1/plugins/manifest` and writes a deterministic `selfhelp.plugins.lock.json`. It intentionally does not modify `package.json`; runtime URLs remain decoupled from host dependencies.

### Host singleton peerDependencies

Plugin frontend source packages must keep host singletons external/peer dependencies when building their ESM runtime bundle:

- `react`
- `react-dom`
- `next`
- `@mantine/core`
- `@mantine/hooks`
- `@tanstack/react-query`
- `@selfhelp/shared`

CI runs `npm ls react`, `npm ls react-dom`, `npm ls @tanstack/react-query`, `npm ls @mantine/core` and fails if any returns more than one version. This prevents the "two React copies" plugin failure mode.

### Lookup-driven enums

All enum-like values consumed by frontend code (status badges, scope selectors, channel pickers, etc.) come from the lookups API. Do not hardcode enum string unions in plugin-related UI components; pull them through the existing lookup hook.

### Plugin version semantics (for UI badges)

- **patch** — code change only, no DB change.
- **minor** — always carries a DB change.
- **major** — breaking change.

The "Update available" badge and the "Update warnings" tooltip in `/admin/plugins` derive their copy from this rule plus the registry's `breaking` flag.

### Plugin SDK boundary

The only file plugins should import from the SelfHelp side is `@selfhelp/shared/plugin-sdk`. Do not export new frontend APIs to plugins through ad-hoc paths — extend the SDK in `sh-selfhelp_shared` and depend on it from this repo.

## AI Change Response Expectations
When making changes, mention the relevant impact on:
- Release compatibility, especially whether a change is pre-1.0.0 cleanup or post-1.0.0 breaking behavior.
- Accessibility, including semantic structure, keyboard support, focus management, labels, and screen-reader behavior for affected UI.
- SSR/client boundaries.
- Server-rendered first paint and hydrated client responsiveness.
- React Query keys, cache tiers, invalidation, or hydration.
- BFF, auth, cookies, CSRF, or permissions.
- Affected hooks, types, API contracts, and shared contracts.
- Required backend coordination, if any.

## Security Rules
- Browser code must never read or store JWTs.
- Auth cookies: `sh_auth`, `sh_refresh`, and `sh_impersonate` are httpOnly.
- Browser-readable cookies are limited to non-secret UI/support values such as `sh_csrf`, `sh_lang`, `sh_accept_locale`, color scheme, preview, and impersonation target email.
- Unsafe browser requests rely on CSRF double-submit: `sh_csrf` cookie plus `X-CSRF-Token` header from Axios.
- Do not import `src/config/server.config.ts` into client code.
- Do not add raw `Authorization` headers in browser API clients.
- Sanitize rendered HTML with `isomorphic-dompurify` utilities; do not import `dompurify` directly in components.
- Keep Symfony/internal URLs server-side except asset URL use.

## API Rules
- Add endpoints to `src/config/api.config.ts` as `{ route, permissions }`.
- `src/config/__tests__/api-route-contract.test.ts` compares every entry with the backend's generated `docs/reference/access/api-routes.json` (read through `SELFHELP_BACKEND_DIR`, default the sibling `../sh-selfhelp_backend`): path, method from the call sites, permissions as a set. A new or changed entry must pass it; known mismatches are listed in the test with their finding and must keep failing until fixed.
- Static admin screens live in `src/config/admin-screens.ts` (one `read_permission` each); the menu and its search read that list. After adding or changing one, run `npm run access:screens` and commit `docs/reference/admin-screens.json`.
- Every mutating endpoint (`post`/`put`/`patch`/`delete`) must declare the `permissions` it requires. A write endpoint with `permissions: []` silently passes the client-side permission gate, so an empty array is only acceptable for genuinely public/self-service routes and must carry a comment saying so.
- For shared public endpoints, align with `@selfhelp/shared` first.
- Use `permissionAwareApiClient` in domain API clients.
- Avoid runtime argument-shape guessing in API helpers (e.g. probing an `unknown[]` rest param to decide whether the last arg is an `AxiosRequestConfig`). Prefer explicit typed parameters; if a variadic heuristic is genuinely unavoidable, centralize it in one documented helper rather than copy-pasting it per verb.
- `apiClient` is the raw Axios instance and should only be used for special internal cases.
- Browser Axios base URL is `/api`.
- Standard API data is wrapped in the Symfony envelope: `status`, `message`, `error`, `logged_in`, `meta`, `data`.
- Non-JSON exceptions currently include the AI section prompt markdown endpoint and the `/api/auth/events` SSE route.
- Query hooks should use `REACT_QUERY_CONFIG.QUERY_KEYS` and `CACHE_TIERS`.
- Use React Query `select` for data transformations when practical.
- Invalidate specific keys after mutations; avoid global invalidation.

## Database Rules
- This frontend repo has no database migrations.
- Backend owns schema, migrations, style/field catalogs, permissions, and API contracts.
- Frontend changes must stay aligned with backend JSON schemas and `@selfhelp/shared`.
- Translatable fields hold texts, one value per language; property and config fields are not translatable and are saved once, with no language (`propertyFields` of a section save).
- For new CMS style components, update types, exports, and `BasicStyle.tsx` registration; coordinate backend field/style definitions separately.

## Testing Rules
- **Run only the tests related to your change — never the whole suite.** The full suite is very slow, so scope every run to the touched code: a single spec (`npm test -- path/to/file.test.tsx`) or `npm run test:changed` (git-changed files). Run the full suite (including E2E/visual) only when explicitly asked or right before a release/push.
- **Always write task-specific tests and add them to the suite.** Every change ships with its own focused test(s), committed alongside it so they run as part of `npm test`/CI. Never rely on the existing suite alone to cover new behaviour.
- Vitest is configured (jsdom + Testing Library + MSW). Run `npm test` (single run), `npm run test:watch`, or `npm run test:changed` (fast loop on git-changed files). Tests live next to code under `__tests__/`; shared helpers under `src/test-utils/`.
- Also use: `npm run tsc`, `npm run lint`, `npm run dead`, `npm run unused`, `npm run prune`, `npm run headers:check`.
- Do not claim tests passed unless you ran the relevant command.
- Add focused tests only if the project adds or already has a matching test setup.

### Canonical Testing Rules (all SelfHelp repos)

These are the canonical SelfHelp testing policy, shared verbatim across the backend, frontend, shared package, mobile app, and every plugin repo. They describe the target conventions. The frontend Vitest toolchain (Vitest + Testing Library + MSW, Slice 6) and Playwright E2E (Slice 7, `npm run test:e2e` / `npm run test:golden`, specs under `e2e/`) are configured. A rule applies as soon as the tooling it references exists in this repo.

1. Every new feature ships with at least one automated test at the appropriate layer (unit / integration / contract / E2E).
2. Every bug fix ships with a regression test that fails before the fix and passes after.
3. Every new API endpoint ships with a JSON-schema contract test **and** a permission-matrix test (admin/editor/user/guest + at least one negative cross-scope case).
4. Every new CMS style, action type, scheduled-job type, plugin event subscriber, or plugin realtime topic ships with an integration test for registration → use → cleanup.
5. Every new business workflow extends a golden-workflow test in `tests/Golden/` (backend) and, where a UI is involved, `e2e/golden/` (frontend / mobile).
6. Before writing or changing a test, perform a short **test impact analysis**: which workflow can break, which services/controllers/screens/plugin contracts are touched, which existing tests should fail, which new regression test is needed. Tests existing only to inflate coverage are rejected.
7. Tests do not depend on developer credentials. Use the seeded `qa.admin/editor/user/guest@selfhelp.test` personas.
8. QA fixtures use the production permission model. Seed test users through the same `Lookup userStatus/userTypes`, `Group`, `Role`, and `rel_groups_users` entities that production `src/Command/CreateAdminUserCommand.php` uses. Special permissions go through normal admin/domain services, never raw SQL.
9. All test data writes use the `qa.` / `qa-` / `qa_` prefix. Tests never create/update/delete non-QA business records. Read-only access to system baselines (languages, permissions, styles, lookups, plugin metadata, role/group/page-type) is allowed.
10. Tests self-clean (DAMA transaction rollback or an explicit `afterEach`). Integration/golden tests pass the `QaCleanupVerifier` (or the per-repo equivalent).
11. Do not mock domain behaviour in integration/golden tests. Unit tests may use deterministic test doubles but must not hide real business logic. Mock external dependencies (network, time, filesystem) at the boundary only.
12. Date/time tests use `Symfony\Bridge\PhpUnit\ClockMock` (PHP), `vi.useFakeTimers()` (Vitest), or `page.clock.install()` (Playwright).
13. Mercure events are verified via `MercureTestRecorder` (backend) or `mockMercureHub` (shared); never by polling.
14. Anti-flakiness: no `sleep()`, no external internet, no random IDs in fixtures or assertions, no order-dependent tests, no developer-machine absolute paths.
15. The full suite passes in random order. `composer test:random` (or the per-repo equivalent) runs nightly.
16. Test names describe business behaviour, not the method under test (e.g. `testFinishedFormSubmissionSchedulesAndExecutesActionEmailJob`, not `testSubmit`).
17. Prefer asserting public/domain-visible effects (API response, admin API view of scheduled jobs, Mercure event, rendered page) before internal implementation details. DB/queue assertions are secondary or a fallback.
18. Snapshot updates (Vitest, Playwright screenshots, response fixtures) must be intentional: the change is expected, the PR explains why, and a reviewer can compare before/after. Never run `--update-snapshots` just to make CI green.
19. Performance: any test slower than 10s is `@group golden` under `tests/Golden/` (or the per-repo golden area). PR-tier suites complete in under 10 minutes per repo.
20. Coverage gates: ≥ 70% line on `src/Service/**` + `src/Controller/**` (backend); ≥ 60% on new files (other repos). PRs dropping coverage by > 1% on changed files are blocked.
21. Use the standard test commands defined in this repo's Build / Dev Commands section. Never invent new test command names.
22. Tests assert **meaningful behaviour**, not just status codes. At minimum: status + envelope shape + key returned fields + one public side effect.
23. **Do not change production logic to make tests pass.** If a test reveals a production issue, fix the production code and explain in the PR. If the test expectation is wrong, fix the test.
24. **Smallest runnable proof**: after every 1–3 file changes, run `test:changed` (or the single new test file). Do not extend a slice while its current state is red for an unknown reason.
25. **Contract tests for FE/mobile/plugin-consumed responses**: every API response field consumed by frontend, mobile, or plugin code must exist in a JSON Schema under `config/schemas/api/v1/` plus a TypeScript type in `@selfhelp/shared`. Schema drift fails CI. Consumers must not depend on undocumented response fields.
26. **Negative-permission tests are mandatory** for every permission-sensitive endpoint: allowed user → success; lower-privileged user → 403; unauthenticated user → 401; cross-scope/group user → 403 or 404 per the established access rule.
27. **Security regression tests** are required for any change to authentication, authorization, CSRF, JWT issuance/refresh/revocation, logout/session invalidation, plugin trust level or capabilities, or ACL cache invalidation. Security tests assert failure behaviour, not only success.
28. **API backward compatibility**: do not remove or rename a response field without (a) a schema version bump, (b) a shared TS type update, (c) frontend/mobile/plugin adaptation in the same PR, and (d) a changelog entry.
29. **Performance budgets** for critical APIs are asserted in smoke/golden tests: login < 500 ms, admin pages list < 1000 ms, form submit < 1000 ms in the test env. Regressions above 2× the budget block PRs; 1.5×–2× warns. The single source for these numbers is `e2e/utils/perf.ts` (`PERF_BUDGETS` + the `measure` wrapper) — kept under `e2e/utils/` alongside every other e2e helper (`a11y.ts`, `targets.ts`, `loginAs.ts`, `env.ts`), **not** the plan's suggested `e2e/support/perfBudget.ts`, so all e2e helpers stay in one directory. The backend mirror is `tests/Support/PerfBudget.php` (with `Timing` aliasing it); do not redefine the numbers anywhere else.
30. **No real outbound** in tests: tests never send real email/SMS/push/webhooks/external HTTP. Use `RecordingNotifier`, MSW, or a mocked HTTP client, and assert the content of the captured message.
31. **Environment isolation**: test reset commands refuse to run unless `APP_ENV=test`, the database name contains `_test`, the host is in the allow-list, and `--force` is provided. Reset prints the target database name before destroying it.
32. **Fixture version**: `QaBaselineFixture` exposes `QA_FIXTURE_VERSION`; smoke tests print and assert it. Stale fixtures fail fast with a clear message.
33. **CI failure artifacts**: CI uploads PHPUnit logs, coverage report, Playwright traces/videos/screenshots, docker container logs, and a sanitized test DB dump for failed golden tests.
34. **Accessibility checks** for Playwright golden specs use axe-core on the login page, admin page editor, public form page, and plugin admin page.

### Frontend-specific testing additions

- CMS style components: a Vitest render test under `src/app/components/frontend/styles/__tests__/`.
- Admin screens: a Playwright spec under `e2e/admin/`; if the screen drives a workflow, also extend `e2e/golden/`.
- React Query hooks: assert query keys, stale times, invalidation, and the BFF route via a Vitest test next to the hook. Mock the network with MSW only — never hit a real backend from a unit test.
- Test utilities live under `src/test-utils/` (`renderWithProviders`, `msw/createHandlers`, `msw/server`, `setup`). MSW handlers are **inline by design**: `createHandlers.ts` builds responses programmatically with `apiEnvelope<T>()`, which mirrors the backend `ApiResponseFormatter` shape (`status`/`message`/`error`/`logged_in`/`meta`/`data`). There is intentionally **no** `src/test-utils/snapshots/` directory of committed backend JSON — keeping the envelope in one typed builder avoids snapshot drift and a second source of truth. If a test needs a specific payload it passes a custom handler via `server.use(...)`; response **shape** is guarded by the schema-parity check (rule 25), not by stored fixtures.
- Accessibility (rule 34): `e2e/a11y/a11y.spec.ts` runs axe-core (`e2e/utils/a11y.ts`, fails on `serious`/`critical` WCAG A/AA) on the login page, the QA form page, the admin page editor, and the plugin manager admin page (`/admin/plugins`). Each check audits the page's `main` content landmark — shared layout chrome (admin sidebar/header, site header/footer, debug menu) is out of scope, and `color-contrast` is tracked, non-blocking theme debt. The harness exports the seeded QA + admin personas, so all four run with **no skips**; the env guards only skip a hand-run without those credentials.
- Visual regression (Slice 11): `e2e/visual/visual.spec.ts` screenshots the public home + login pages, the authenticated QA form, and 3 admin pages via `toHaveScreenshot` (targets in `e2e/utils/targets.ts`, env-overridable). The harness seeds only **missing** baselines (create-only `--update-snapshots=missing`) so `npm run test:visual` is green out of the box on any machine. The authoritative baselines are **Linux** (CI) and are refreshed ONLY through the labelled `visual-snapshots` workflow (PR label `update-snapshots`) or `workflow_dispatch mode=update` — never by committing `--update-snapshots` output from a Windows/macOS machine (rule 18).
- **Coverage gate state (rule 20):** frontend coverage is **advisory / non-blocking** today. `vitest.config.ts` declares an istanbul `coverage` block (reporters `text-summary`/`html`/`lcov`) with **no `thresholds`**, so `npm run test:coverage` never fails on a coverage number. Only `@selfhelp/shared` ships a **blocking** coverage gate; the frontend "≥ 60% on new files / no > 1% regression" target in rule 20 is intentionally **staged** — promote it to a blocking job (add `coverage.thresholds`) only in a dedicated reviewed PR once the baseline clears the target, so it ratchets up rather than blocking every merge. Until then, generate reports on demand and do not let changed-file coverage regress. (Mirrors the backend's staged stance — see the host `docs/developer/15-testing-guidelines.md` "Coverage gates".)
- Lighthouse (`lighthouserc.json` + `.github/workflows/lighthouse.yml`) is **warning-only**: every assertion is level `warn` and the step is `continue-on-error`. Promote a metric to a hard gate only in a dedicated reviewed PR once the baseline clears target.
- Standard frontend test commands: `npm test`, `npm run test:watch`, `npm run test:changed` (fast loop), `npm run test:e2e`, `npm run test:golden`, `npm run test:a11y`, `npm run test:visual`, `npm run test:visual:update` (regenerate visual baselines — CI/Linux only), `npm run test:access` (least-privilege walk), `npm run access:screens` (regenerates `docs/reference/admin-screens.json`), `npm run e2e:up` / `npm run test:dev` / `npm run e2e:down` (kept-alive QA stack). Do not invent new names.
- **Screen proof in a task** (workspace `concepts/commands/testing.md` 10a): a journey spec that shows a screen imports `test`/`expect` from `e2e/utils/shots.ts`, calls `pageShots(page)` and `shots.take(checkId, 'desktop' | 'phone', state)`; pictures are saved only when `SELFHELP_E2E_SHOTS` names a folder. A console or page error fails the test unless `CONSOLE_ALLOWLIST` lists it with a reason. Records a spec creates get their names from `runId()` (`e2e/utils/runId.ts`) and are removed by the spec. Run it with `npm run test:dev -- <spec>` against `npm run e2e:up`; never reset that stack.

## Build / Dev Commands
- `npm install`: install dependencies.
- `npm run dev`: start Next dev server with Turbo.
- `npm run dev:fast`: start dev server on port 3000.
- `npm run build`: production build.
- `npm run start`: start built app.
- `npm test`: Vitest unit/component tests (single run).
- `npm run test:watch`: Vitest in watch mode.
- `npm run test:changed`: Vitest on git-changed files (fast loop).
- `npm run test:e2e`: Playwright E2E (specs under `e2e/`; needs a running stack + `BASE_URL`).
- `npm run test:golden`: Playwright golden workflow specs (`e2e/golden/`).
- `npm run test:access`: Playwright least-privilege walk (`e2e/access/`; the harness starts the QA stack, one worker, about 16 minutes): restricted personas sign in, open every screen of `src/config/admin-screens.ts` from the menu, and fail on a write control without its right, a wrong menu or any 400/403. CI job `e2e-access` on PRs touching admin or access files.
- `npm run test:a11y`: Playwright axe-core accessibility specs (`e2e/a11y/`; needs a running stack).
- `npm run e2e:up`: start the kept-alive QA stack (backend 8100, `next dev` 3100, no Playwright) and return; a second call starts nothing. `-- --with-fixture-plugins` adds the fixture plugins. It has its own database, Redis database, topic prefix and backend copy, so it runs beside the profile runs (`test:golden`, …). Details: `docs/developer/e2e-profiles.md`.
- `npm run test:dev -- <spec files>`: run those specs against the kept-alive stack, Chromium, no reset; refuses without a running stack.
- `npm run e2e:down`: stop the kept-alive stack; exits 1 and keeps its state when something is left (run it again).
- `npm run test:visual`: Playwright visual-regression specs (`e2e/visual/`; diffs against committed Linux baselines).
- `npm run test:visual:update`: regenerate visual baselines (run in CI/Linux via the `visual-snapshots` workflow, not locally).
- `npm run tsc`: TypeScript check.
- `npm run lint`: ESLint.
- `npm run lint:fix`: ESLint autofix.
- `npm run dead`: Knip unused/dead code check.
- `npm run unused`: ts-unused-exports.
- `npm run prune`: ts-prune.
- `npm run headers:check|add|remove`: SPDX header tooling.

## Common Tasks
- Add an API feature: update `api.config.ts`, add/extend a domain API file under `src/api`, add request/response types, add a React Query hook, and invalidate precise keys after mutations.
- Add an admin screen: create route under `src/app/admin`, wrap with `AdminShell`, place UI under `src/app/components/cms/<feature>`, use existing hooks and permission helpers. Register it in `src/config/admin-screens.ts` and give it its search entry in `NavigationSearch` (`SEARCH_SCREENS`; `tsc` fails without one). Everything the admin offers is searchable (workspace `concepts/rules.md` 12.3): a new function inside a screen (export, import, history) goes into that screen's search words.
- Add a public CMS style: create the style component under `src/app/components/frontend/styles`, export it from `SelfHelpStyles.ts`, add its case to `BasicStyle.tsx`, update style types, and keep backend field definitions aligned.
- Add shared UI: place cross-context pieces under `src/app/components/shared`; place CMS-only shared pieces under `src/app/components/cms/shared`.
- Update docs: update the current architecture docs when changing SSR/BFF/cache/auth behavior.

## Do Not Do
- Do not store tokens in localStorage/sessionStorage.
- Do not bypass the BFF from browser code.
- Do not import server-only config into client files.
- Do not add broad `queryClient.invalidateQueries()` calls.
- Do not add duplicate components or nearly identical types.
- Do not rely on stale docs when current source disagrees.
- Do not add a new `/api/*` route just to transform a Symfony response unless it needs BFF-only behavior such as cookies, CSRF, or streaming.
