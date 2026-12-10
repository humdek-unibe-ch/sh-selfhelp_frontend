# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Researchers and study staff who run studies on SelfHelp 2 through the admin CMS: they build pages and forms, manage participants, groups and roles, set up actions that send messages or move people between groups, and check what happened to a participant. They are experts in their study, not in software. Participants use the public pages; those are out of scope for this record.

## Product Purpose
SelfHelp 2 is a CMS for running research studies: pages built from sections, forms and surveys, participants with groups and roles, actions and scheduled jobs that react to what a participant does, and a mobile app. The admin must let a researcher do a task quickly and be sure of the result.

## Operating Context
Used mostly on laptops and desktops, during study set-up and while a study runs; tablets and phones are occasional. The admin on a phone is not a priority: laptop and desktop work comes first, and phone-specific improvements wait until then. The floor still holds: every admin screen must work from phone width up, nothing breaks or becomes unreadable: on a phone, people view, search and make light edits (change a field, save, publish); heavy editing such as drag and drop, building page structure or bulk changes may need a larger screen. Dense screens may show less at once on small screens, but what they show stays readable and usable. People return to the same screens often, so a screen remembers how they set up their view (columns, folded counts). Some people may not see everything: rights and blinding hide data.

## Capabilities and Constraints
- Next.js, Mantine 9 and Tailwind; the look is Mantine. The admin has one look built from shared parts (modals, page header, filters, admin table, empty state).
- Rights come from the server; the screen must not show or imply what the person may not do.
- Everything the admin offers is searchable.
- Wording is for researchers: "Reminder", "Group", "Task done", not job types, hashes or ids.
- View choices (columns shown, folded counts) are kept per browser for now; the server has no store for UI preferences yet (only time zone, language, communication and CMS preferences). Moving them to the person's account needs a backend endpoint.
- Undecided: a theme for colours and radii beyond Mantine defaults; a design for participant pages and the mobile app.

## Evidence on Hand
Real screens in `src/app/components/cms/` and the rules in `AGENTS.md` and the SelfHelp concepts repository (`rules.md` section 12). The seeded QA personas and test data give real content to look at. No user research exists; no researchers are available for testing.

## Product Principles
1. The task first: what the user came to do or check is the first thing on the screen.
2. One look: reuse the shared parts; extend them instead of making a second style.
3. Plain words: say what happened and why, next to the thing it is about.
4. Every state has a place on the screen: loading, empty, error, and the states of the data itself.
5. Rights and blinding decide what is shown; never guess on the client.
6. Calm screens: nothing moves under the person while it loads, and the controls they use stay within reach.

## Accessibility & Inclusion
Accessibility is a default requirement for all admin UI: semantic HTML, a name for every control, visible focus, keyboard use, enough contrast, no meaning by colour alone, announced status and errors, and respected reduced-motion settings. The full list is in `AGENTS.md` ("Accessibility Rules").
