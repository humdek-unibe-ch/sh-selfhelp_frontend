# Comparing page versions

Audience: Researchers and content editors who publish CMS pages.
Status: active.
Applies to: SelfHelp2 frontend 0.2.0 with core 0.2.0 (admin page editor).
Last verified: 2026-12-02.
Source of truth: `src/app/components/cms/page-versions/version-comparison-viewer/` (the comparison dialog).

Every time you publish a page, SelfHelp keeps that state as a version. You can compare two versions, or your current draft with a version, to see what changed before you publish or restore.

## Open a comparison

1. Open the page in the admin page editor.
2. Open **Version History**.
3. Click **Compare** on a version. The **Compare versions** dialog opens; change the two versions in the two lists at the top if you want another pair.

The older version is always shown as **Before** and the newer one (or the draft) as **After**.

## What the comparison shows

- **A short summary in plain words** at the top, for example "Version 5 added Button “Save” to Card “Intro”". Long lists end with "and N more changes".
- **Page settings** that changed (title, URL and the other page fields).
- **Texts grouped by language**: each changed text of each language, so a translation update reads as one group.
- **One card per changed section**, with:
  - where it sits in the page (for example Card “team-card” › Button “cta-contact”);
  - its style and a badge: **Added**, **Removed**, **Changed** or **Moved**;
  - each changed setting with the title you see in the section inspector, as Before and After.
- **Coloured bars** mark each row: green for added, blue for changed, red (struck through) for removed. The badge words say the same, so the colours are never the only hint.
- **Technical details**: the full page of both versions as a coloured line-by-line comparison, for developers.

## Expected result

You can tell what a publish changed without reading JSON. If nothing differs, the dialog says "These two versions are the same." With an older server that does not send the page structures, the dialog falls back to a side-by-side text comparison.

## Related

- [How publishing works](index.md#how-publishing-works)
- [Editing a page with others](page-editing-lock.md)
