# Frontend Developer Documentation

Audience: Frontend developers and technical operators.
Status: active.
Applies to: SelfHelp2 Next.js frontend.
Last verified: 2026-12-08.
Source of truth: Frontend source code, configuration, and tests in this repository.

Technical documentation for the Next.js frontend. See [../README.md](../README.md) for the whole-repo docs map.

## Architecture

- [ssr-bff-architecture.md](ssr-bff-architecture.md) - Current Server Components vs Client Components and the Backend-For-Frontend proxy model.
- [architecture-layers.md](architecture-layers.md) - Layer rules (API vs components) enforced by ESLint (`selfhelp/layers`, rule 1.4c).
- [component-hierarchy.md](component-hierarchy.md) - Component tree and composition.
- [data-flow.md](data-flow.md) - Data flow between server, BFF, and client.
- [styling-system.md](styling-system.md) - Mantine + Tailwind styling system.
- [admin-ui-design-context.md](admin-ui-design-context.md) - How admin screens are designed with the impeccable skill, `PRODUCT.md` and `DESIGN.md`, and how to keep them true.

## Core systems

- [developer-guide.md](developer-guide.md) - Day-to-day development overview.
- [react-query-mutations.md](react-query-mutations.md) - React Query mutation patterns.
- [token-refresh-solution.md](token-refresh-solution.md) - Token refresh handling.
- [drag-drop-implementation.md](drag-drop-implementation.md) - Drag-and-drop implementation.
- [plugins.md](plugins.md) - Frontend plugin runtime integration.
- [mobile-preview-panel.md](mobile-preview-panel.md) - The page-editor Mobile preview panel, its protected mint route, the iframe URL builder, and live-reload dev.
- [system-maintenance-admin.md](system-maintenance-admin.md) - The `/admin/system` maintenance, health, and connected-update screen.
- [asset-management.md](asset-management.md) - Admin assets: uuid identity, edit/replace, default alt, and per-asset group access.
- [live-sync.md](live-sync.md) - Live sync: one stream per browser (visitors too), the tag map to query invalidations, the access stamp, `valid_until`, keep-typed-input notices and page views.
- [form-lists.md](form-lists.md) - The `entry-form-list` and `data-view` styles: server-rendered first paint, URL state, cache identity, writes, unsaved input, history and the visual list editors.

## Testing

- [e2e-profiles.md](e2e-profiles.md) - The Playwright profiles run through `scripts/e2e-stack.mjs` (golden, a11y, visual, admin, plugin, access) and the least-privilege walk.

## Operations and debugging

- [debug-configuration.md](debug-configuration.md) - Debug configuration.
- [performance-monitoring-guide.md](performance-monitoring-guide.md) - Performance monitoring.
- [tailwind-css-troubleshooting.md](tailwind-css-troubleshooting.md) - Tailwind CSS troubleshooting.

## Numbered guides

The modular developer guides live in [guides/index.md](guides/index.md).

## Related references

- [../reference/index.md](../reference/index.md) - API, component, configuration, and helper references.
