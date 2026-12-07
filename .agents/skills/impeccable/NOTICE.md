# Impeccable in this repository

- **Source:** https://github.com/pbakaus/impeccable, commit `e94539ca3` (read 2026-12-04), Apache-2.0 (see `LICENSE`).
- **Installed:** `SKILL.md` and `reference/` only, from the Claude Code build, with one change: its own paths read `.agents/skills/impeccable/` instead of `.claude/skills/impeccable/`, so one copy serves every agent. `.claude/skills/impeccable/SKILL.md` is a short pointer that makes `/impeccable` work in Claude Code.
- **Left out on purpose:** the launcher (`scripts/impeccable`, a program it downloads and runs), its hooks and its detectors. The skill's own "Launcher unavailable" path applies: it reads `PRODUCT.md` and `DESIGN.md` in the repository root directly. Do not add the launcher or turn the hook on without reading it and asking first.
- **Project context:** `PRODUCT.md` and `DESIGN.md` in the repository root. The skill follows them; keep them true.
- **Updating:** change the pinned commit only on purpose, compare the diff, and keep the launcher out unless reviewed.
