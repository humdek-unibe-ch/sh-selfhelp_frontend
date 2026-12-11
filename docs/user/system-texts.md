<!--
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
-->

# System texts and global values

Audience: CMS administrators and content editors (non-technical).
Status: active.
Applies to: SelfHelp2 admin System texts screen (`/admin/system-texts`) and the global values (`/admin/global-values`, also on the configuration page `sh-global-values`).
Last verified: 2026-12-11 (Global values screen in the System menu).
Source of truth: Observable behaviour of the System texts screen and the configuration editor in this frontend build.

## System texts

System texts are the words SelfHelp brings along: server messages (a refused login), the labels of the website
("Reset search and filters", the pager), the screens of the mobile app and the mails. Each one ships in English;
you can change it in every language.

You open the screen with the right to read texts (`admin.text.read`). Changing and resetting needs the right to update
texts (`admin.text.update`); without it the screen says so and shows the texts read only. Search for **System texts**
in the admin sidebar or with the admin search.

### What you see

1. **Search** — finds a key or a text; **Only changed texts** shows the texts an admin changed.
2. **Language switch** — one switch for the whole screen; every text shows in that language.
3. **Areas** — the texts grouped by where they appear: server, web, mobile, mail, and one group per plugin.
4. **One card per text** — its key, the text in the chosen language, the `{{variables}}` it may use, and the ones it
   must keep ("Must keep: …"). A badge says where the text comes from in this language:
   - **Built-in** — the text SelfHelp ships in this language;
   - **Built-in English** — no text in this language, visitors see the English one;
   - **Inherited from …** — no text in this language, visitors see the default language's (marked "changed" when
     an admin changed that one);
   - **Changed** — an admin's text;
   - **Not saved** — you typed a change that is not saved yet.

### Change and reset a text

1. Choose the language, find the text and type the new one. An empty input shows, greyed, the text visitors see now.
2. Click **Save N changes** (for example **Save 2 changes**). The badge turns to **Changed**; visitors get the new
   text at their next page.
3. To go back to the built-in text, click **Reset to built-in** on the text and save again.

A text that drops a variable it must keep (for example the activation link of a mail) is refused with a
message, and nothing is saved.

The mail texts also show on the configuration page `sh-mail-config` and the nine update texts of the mobile app on
`sh-mobile-config` ("Update required screen", "Update available hint"), in place, with their own language switch and
**Save texts**. They are the same texts as on this screen.

### History

The clock button next to the title (**History**) lists every saved change of the system texts, newest first: who
saved it, when, and how many texts changed. Changes from the Translations screen are listed too, and so is the
removal of a plugin's texts when that plugin is purged. Everyone who can open the screen can read the history.

### When someone else saved first

If another admin saved one of the texts you changed after you opened the screen, your save is refused and nothing is
saved. The screen says "Someone else changed these texts since you opened them. Reload, then make your change again."
Your unsaved edits stay in the inputs until you reload, so you can copy them. **Reload texts** reads the texts again,
shows the other admin's version and drops your unsaved edits; then make your change again and save. The same happens
on `sh-mail-config` and `sh-mobile-config`.

## Global values

Global values are texts every page, mail and action can use as `{{globals.<name>}}`, for example the name of the
study. Open **System > Global values** in the admin menu (or search "global"); people who may edit pages also find
the same panel on the configuration page `sh-global-values`. Each value has a text per language; a language without a
text shows the default language's text.

- Reading needs the right to read texts, changing them the right to update texts. Someone with only the right to read
  texts sees the values and their history, without Save, Add or delete.
- **New variable** and **Add** create a value; the trash button deletes it in every language when you save.
- **Save values** writes your changes; the history button lists earlier changes.
- If someone else saved one of the values you changed after you opened the page, the save is refused with "Someone
  else changed these values since you opened them." and **Reload values** reads them again, as for system texts.

Translators can also translate system texts and global values on the [Translations](translations.md) screen.
