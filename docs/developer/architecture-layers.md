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

The browser reaches the backend through a fixed layer stack. ESLint enforces it in the existing lint gate (`npm run lint -- --max-warnings=0`). A new break fails lint; do not add an exception.

## Layers

| Layer | Where | May call the network? | May import components under `src/app/components/`? |
| --- | --- | --- | --- |
| Components and screens | `src/app/components/`, admin and public routes under `src/app/` | No — use a client in `src/api/` (or a hook over one) | Yes (same layer) |
| Hooks | `src/hooks/` | No — same as components | Yes |
| API clients | `src/api/` | Yes (Axios / `permissionAwareApiClient` / `fetch`) | No |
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

## Exception list

Empty since task `2026-12-08-architecture-cleanup` part 2 (F576 fixed). Where the former breaks now live:

| Former call site | API / types home |
| --- | --- |
| `usePluginJsonLogicOperations`, `PluginsProvider` | `src/api/plugins-manifest.api.ts` (`fetchPluginsManifest`) |
| `useMobilePreviewAvailability` | `src/api/live-preview.api.ts` (`fetchMobilePreviewVersion`) |
| `LivePreview` editor warm-up | `src/api/live-preview.api.ts` (`warmEditorRoute`) |
| `useAclEventStream` session probe | `src/api/auth.api.ts` (`AuthApi.probeUserDataSession`) |
| `acl-conversion.utils` type import | `src/types/acl-page.types.ts` (`IAclPage`) |

## How to fix a violation

1. **`fetch` / default `axios` in a component or hook:** add a function in `src/api/` (domain client over `permissionAwareApiClient`, or a thin `fetch` wrapper when the call needs a raw `Response`), call it from the component or from a hook in `src/hooks/`.
2. **Component import from `src/api/`, `src/utils/`, or `src/types/`:** move the shared type or helper out of `src/app/components/` into `src/types/` or `src/utils/`, then import from there.
3. Do not add an ESLint disable or a new exception. Do not weaken the rule.

## How to run it

```bash
npm run lint -- --max-warnings=0
# or a single file:
npx eslint src/path/to/file.ts
```
