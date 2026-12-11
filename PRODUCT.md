# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

This repository is the web frontend: the admin CMS and the participant pages. The mobile app (Expo, repository `sh-selfhelp_mobile`) renders the same CMS content natively and is designed in its own repository.

## Users
- **Researchers and study leads** build a study in the admin: pages and forms, groups and roles, actions that send messages or move people between groups. They run it and check what happened to a participant. They are experts in their study, not in software.
- **Study staff and assistants** do the day-to-day work with fewer rights: participants, registration codes, groups, scheduled jobs and collected data.
- **Instance admins and IT** keep an instance running: plugins, system updates, roles and rights, cache, audit logs and the scheduled job runner.
- **Participants** use the study's pages on the web and in the mobile app: sign in, fill in forms and surveys, read content, get reminders. What they see is built by researchers from CMS styles. They are of all ages and range widely in comfort with technology; nothing may assume tech savvy.

## Product Purpose
SelfHelp 2 is a CMS for running research studies: pages built from sections, forms and surveys, participants with groups and roles, actions and scheduled jobs that react to what a participant does, and a mobile app fed by the same content. The admin must let a researcher or staff member do a task quickly and be sure of the result; participant pages must show the study as the researcher built it, on every device.

## Positioning
- **Studies that react:** actions and scheduled jobs respond to what a participant does (reminders, follow-ups, moving between groups).
- **Rights and blinding:** fine-grained group and role rights and blinded data, decided by the server; everyone sees only what they may.
- **Self-hosted, own data:** each institute runs its own instance through `sh-manager`; the data stays in-house; open source (MPL-2.0).
- **Web and mobile from one CMS:** the same pages and forms render on the web and in the mobile app; plugins extend both.

## Operating Context
Studies on SelfHelp are interventions over weeks or months (self-help programmes with modules, reminders and diaries) and surveys and interviews (questionnaires, consent, scheduling, recorded interviews). They are small to medium: tens to a few thousand participants and a handful of staff per study. Many instances run side by side, one per institute or group.

The admin is used mainly on a computer (laptop or desktop), during study set-up and while a study runs; tablets and phones are occasional. Laptop and desktop work comes first, but every admin screen works from phone width up: on a phone people view, search and make light edits; heavy editing (drag and drop, page structure, bulk changes) may need a larger screen. People return to the same screens often, so a screen remembers how they set up their view (columns, folded counts). Participant pages are reached from any device, smaller ones included, so they work just as well on a phone.

## Capabilities and Constraints
- Next.js App Router, SSR first, Mantine 9 and Tailwind; the admin look is Mantine, built from shared parts (modals, page header, filter card, admin table, count tiles, empty state).
- Participant pages are rendered from CMS styles; a style is a cross-repository contract (backend seeds, `@selfhelp/shared`, web and mobile renderers). Their look comes from the researcher's content and CSS classes, not from one product theme.
- **Changes to participant-facing styles and the public frontend are asked of the developer first**, before any design or code change.
- Rights come from the server; a screen never shows or implies what the person may not do.
- Everything the admin offers is searchable.
- View choices are kept per browser for now; the server has no store for UI preferences yet.
- Undecided: a theme for colours and radii beyond Mantine defaults in the admin; a product-wide design for participant pages and the mobile app.

## Voice
- Plain words and short sentences, no jargon, for researchers and participants alike.
- No technical terms as the main text: never ids, hashes, job types or enum names; say what it means for the person ("Reminder", "Group", "Task done").
- The admin interface is in English; participant content is translated per study.
- German participant-facing text uses the formal "Sie".

## Architecture and Rules
The architecture and its rules already exist; design work respects them and does not redesign them. The binding sources are `AGENTS.md` in each repository and the SelfHelp concepts repository (`sh2-concepts`: `concepts.md`, `rules.md`, `plugins.md`); its rules section 12 sets the admin UI rules (a modal does not scroll, one look from shared parts, everything the admin offers is searchable).

## Evidence on Hand
Real admin screens in `src/app/components/cms/`, participant styles in `src/app/components/frontend/styles/`, the rules in `AGENTS.md` and the SelfHelp concepts repository (`rules.md` section 12), and the seeded QA personas and test data for real content. No user research exists and no researchers or participants are available for testing; do not invent quotes, studies or numbers.

## Product Principles
1. The task first: what the person came to do or check is the first thing on the screen.
2. One look per surface: reuse the shared parts; extend them instead of making a second style.
3. Plain words: say what happened and why, next to the thing it is about.
4. Every state has a place: loading, empty, error, and the states of the data itself.
5. The server decides: rights and blinding decide what is shown; never guess on the client.

## Accessibility & Inclusion
Accessibility is a default requirement for the admin and the participant pages: semantic HTML, a name for every control, visible focus, keyboard use, enough contrast, no meaning by colour alone, announced status and errors, and respected reduced-motion settings. The full list is in `AGENTS.md` ("Accessibility Rules").
