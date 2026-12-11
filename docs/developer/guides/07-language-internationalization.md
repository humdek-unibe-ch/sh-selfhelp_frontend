/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# 7. Language System & Internationalization

Audience: Developers and technical operators.
Status: active.
Applies to: SelfHelp2 Next.js frontend.
Last verified: 2026-12-10.
Source of truth: Runtime code, configuration, and tests in this repository.

## Language Architecture

The system supports multiple languages with ID-based backend communication:

```mermaid
graph LR
    A[Language Context] --> B[Language ID: 1,2,3...]
    B --> C[API Calls with language_id]
    C --> D[Backend Translation]
    D --> E[Localized Content]
```

## Language Context Structure

```typescript
// src/app/contexts/LanguageContext.tsx
interface ILanguageContextValue {
    currentLanguageId: number;        // Current language ID (1, 2, 3...)
    setCurrentLanguageId: (id: number) => void;
    languages: ILanguage[];           // Available languages
    setLanguages: (languages: ILanguage[]) => void;
    isUpdatingLanguage: boolean;      // Loading state
}
```

## Authentication-Aware Language System

**Non-Authenticated Users**:
- Language preference stored in `sh_lang` cookie for SSR
- Uses public `/languages` endpoint
- Server and client both resolve the same initial language

**Authenticated Users**:
- Language preference stored in the backend user profile
- API call to `/auth/set-language` updates preference
- BFF handles any token rotation through httpOnly cookies

## SSR resolution

Language is resolved server-side **once per request** by
`resolveLanguageSSR()` (in `src/app/_lib/server-fetch.ts`) using a strict
priority chain:

1. `sh_lang` cookie — the explicit user choice, stamped on every change
2. `sh_accept_locale` hint — set by `src/proxy.ts` from the
   browser's `Accept-Language` header on the very first visit
3. First language returned by the live `/languages` endpoint — the DB is
   the source of truth, so no hardcoded id can drift when an admin
   renames or deletes a language

The function returns `{ id, locale, htmlLang, languages }` — `htmlLang`
is dropped onto `<html lang="…">` in the root layout, the rest is
threaded through `ServerProviders` into `LanguageProvider`. The same
call is wrapped in React's `cache()` so calling it from the layout, the
page, and `generateMetadata` only hits Symfony once.

## Switching language (browser)

`LanguageContext.setCurrentLanguageId` stamps the `sh_lang` cookie via
the shared `writeBrowserCookie` helper (`src/utils/auth.utils.ts`) and
invalidates the language-scoped query keys. The next SSR pass picks
the cookie up automatically; the URL is **not** modified — there is no
`?language=…` parameter anymore.

## Content Translation System

Languages are numbered from 1 (the first content language of the install); there is no language-independent
language and no id that means "all". A field is either a text or a property:

**Field Processing Rules**:

1. **Texts** (`translatable: true`, scope `content`): one text per language
   - Edited per language with one language switch for the whole inspector; a language that has no text shows
     the default language's text greyed out, and the field's reset button removes the text again
   - Saved for every language: `contentFields[{ fieldId, languageId, value }]`; an empty value removes the text
   - Visitors get the text in their language, else the default language's
   - Examples: titles, descriptions, content, the label of an option

2. **Properties** (`translatable: false`): one value for everybody
   - Saved without a language: `propertyFields[{ fieldId, value }]`
   - Examples: CSS, configuration settings (the five section settings too), URLs

```typescript
// How the section inspector builds its save request (SectionInspector.tsx)
const contentFields = fields.filter(field => field.translatable);
const propertyFields = fields.filter(field => !field.translatable);

contentFields.forEach(field => {
    languages.forEach(language => {
        submitData.contentFields.push({ fieldId: field.id, languageId: language.id, value: texts[field.name]?.[language.id] ?? '' });
    });
});
propertyFields.forEach(field => {
    submitData.propertyFields.push({ fieldId: field.id, value: properties[field.name] ?? '' });
});
```

### Texts of the items of a structured property

Column headers, control and choice labels, quick-action buttons and questions, slider marks and fields-map headers
are texts of their item, not members of the property's JSON. The inspector edits them through
`StructureTextInput` (`src/app/components/cms/shared/text-entry/`) in the same editing language, and the save sends
them as `itemTexts[{ fieldId, itemId, childId?, part?, languageId, value }]` (`buildStructureItemTextEntries` in
`structure-texts.utils.ts`): `itemId` is the lasting id of the item, `childId` a choice of a list control, `part` the
member when the item has more than one text (a quick action's `confirm`). The server reads which members are texts
from the field's text-key declarations.
An item gets its text inputs once it has an id: a new control or quick action gets a generated id (`c` or `a` and 8
characters), and the id of a saved item is read-only, so a text never loses its item. Visitors get the label the
server fills in (`label` of each column, control, choice and quick action) in their language.

## Request language of visitor requests

Every visitor request names the visitor's language as the `language_id` query, so the server answers its messages
(a refused login, a form error) in that language. `LanguageContext` stores the current language with
`setRequestLanguageId` (`src/api/request-language.ts`) during render, and the request interceptor of `base.api.ts`
adds it to every request that is not an admin request (`/admin/...`) and does not name a `language_id` itself; a
`URLSearchParams` query (the raw state of an entry list) keeps all its pairs. The admin CMS stays English and never
sends it. The BFF login route forwards the query to the backend.

## Built-in visitor labels (system texts)

The labels a visitor component draws itself ("Reset search and filters", "Saving for Anna", the pager) are system
texts of the web audience: `GET /texts/web?language_id=<id>` answers `{ language_id, texts }` with every key in the
request language (an admin override, else the built-in text, else the default language's, else English).

```typescript
const t = useSystemText();
t('web.form_list.reset_filters');
t('web.on_behalf.saved_for', { name }); // fills {{name}}
```

`useSystemText()` (`src/hooks/useSystemText.ts`) loads the texts once per language (query key
`SYSTEM_TEXTS(languageId)`, prefetched by the slug layout through `getSystemTextsSSR`) and keeps them until the
`texts` sync tag marks them stale. Until they arrive, and outside a `LanguageProvider`, every key is its generated
English default, so a component never shows a key. The keys are typed (`TWebSystemTextKey` of `@selfhelp/shared`).
Admins change the texts on the System texts screen (see the [System texts guide](../../user/system-texts.md)).
Visitor components keep no English label of their own: `src/app/components/frontend/__tests__/noBuiltInLabels.test.ts`
fails on the old label constants and their English values.

## Language API Integration

```typescript
// Page content with language support
GET /pages/home?language_id=2

// Admin pages with language support
GET /admin/pages/home?language_id=3

// Language preference update
POST /auth/set-language
{
    "language_id": 3
}

// Response includes selected language; token rotation is handled by the BFF
{
    "data": {
        "language_id": 3,
        "language_locale": "de-CH"
    }
}
```

---

**[← Previous: API Layer & Endpoint Management](./06-api-layer-endpoints.md)** | **[Next: Admin Panel & Inspector System →](./08-admin-panel-inspector.md)**
