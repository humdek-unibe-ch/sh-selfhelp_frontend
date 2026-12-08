/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# Architecture layers (ESLint)

Audience: Frontend developers and agents.
Status: active.
Applies to: SelfHelp2 Next.js frontend.
Last verified: 2026-12-08.
Source of truth: `eslint.config.mjs` (`selfhelp/layers/*` blocks) and workspace `concepts/rules.md` rule 1.4c.

The browser reaches the backend through a fixed layer stack. ESLint enforces it in the existing lint gate (`npm run lint -- --max-warnings=0`). A new break fails lint; do not extend the exception list.

## Layers

| Layer | Where | May call the network? | May import components under `src/app/components/`? |
| --- | --- | --- | --- |
| Components and screens | `src/app/components/`, admin and public routes under `src/app/` | No — use a client in `src/api/` (or a hook over one) | Yes (same layer) |
| Hooks | `src/hooks/` | No — same as components | Yes |
| API clients | `src/api/` | Yes (Axios / `permissionAwareApiClient`) | No |
| Utils | `src/utils/` | No | No |
| Types | `src/types/` | No | No |

Server-side doors call Symfony directly and are correct: the BFF routes `src/app/api/**`, `src/app/_lib/server-fetch.ts`, and `src/config/server.config.ts`. They are exempt from the network ban. See [ssr-bff-architecture.md](ssr-bff-architecture.md).

## What the lint forbids

Config blocks in `eslint.config.mjs`, named `selfhelp/layers/...`, severity `error`:

1. **No network call outside the API layer** (`selfhelp/layers/no-fetch-outside-api`, `selfhelp/layers/no-axios-outside-api`): for `src/**/*.{ts,tsx}` except `src/api/**`, `src/app/api/**`, `src/app/_lib/**`, `src/config/server.config.ts`, and test files (`**/__tests__/**`, `**/*.test.{ts,tsx}`):
   - `no-restricted-syntax` on a call of `fetch`, `window.fetch`, or `globalThis.fetch`
   - `no-restricted-imports` on the **default** import of `axios`
   - Named `AxiosError` / `isAxiosError` and type imports from `axios` stay allowed (they are not a call)
2. **Lower layers import no component** (`selfhelp/layers/api-no-component`, `selfhelp/layers/utils-types-no-component`): for `src/api/**`, `src/utils/**`, `src/types/**`, `no-restricted-imports` patterns that match an `…/app/components/…` segment in relative import strings and `@/components` alias paths

Messages name rule 1.4c and tell you to add a function in `src/api/` (or move a shared type out of `src/app/components/`).

## F576 exceptions

Six files today break one rule each. Each is listed in the config with an `F576:` comment. The list only shrinks; fix the break in its own task, do not add files.

| File | Rule exempted | Why |
| --- | --- | --- |
| `src/app/components/cms/plugins/hooks/usePluginJsonLogicOperations.ts` | fetch | Direct `fetch` of the plugin manifest |
| `src/app/components/frontend/plugin-runtime/PluginsProvider.tsx` | fetch | Direct `fetch` of the plugin manifest |
| `src/app/components/cms/live-preview/hooks/useMobilePreviewAvailability.ts` | fetch | Non-API `version.json` probe |
| `src/app/components/cms/live-preview/LivePreview.tsx` | fetch | Non-API editor warm-up `fetch` |
| `src/hooks/useAclEventStream.ts` | fetch | Direct `fetch` of `/api/auth/user-data` |
| `src/utils/acl-conversion.utils.ts` | component import | Type import from `AdvancedAclModal` |

## How to fix a violation

1. **`fetch` / default `axios` in a component or hook:** add a function in `src/api/` (domain client over `permissionAwareApiClient`), call it from the component or from a hook in `src/hooks/`.
2. **Component import from `src/api/`, `src/utils/`, or `src/types/`:** move the shared type or helper out of `src/app/components/` into `src/types/` or `src/utils/`, then import from there.
3. Do not add an ESLint disable or a new exception. Do not weaken the rule.

## How to run it

```bash
npm run lint -- --max-warnings=0
# or a single file:
npx eslint src/path/to/file.ts
```
