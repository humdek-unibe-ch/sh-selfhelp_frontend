# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Researchers and study staff who run studies on SelfHelp 2 through the admin CMS: they build pages and forms, manage participants, groups and roles, set up actions that send messages or move people between groups, and check what happened to a participant. They are experts in their study, not in software. Participants use the public pages; those are out of scope for this record.

## Product Purpose
SelfHelp 2 is a CMS for running research studies: pages built from sections, forms and surveys, participants with groups and roles, actions and scheduled jobs that react to what a participant does, and a mobile app. The admin must let a researcher do a task quickly and be sure of the result, and must show what the system did and why it did nothing.

## Operating Context
Used at a desk on a laptop (about 1366x768 to 1440x900) during study set-up and while a study runs. Researchers return to the same screens often (participants, actions, scheduled jobs, history). Some people may not see everything: blinding hides which study arm a participant is in.

## Capabilities and Constraints
- Next.js, Mantine 9 and Tailwind; the look is Mantine. The admin has one look built from shared parts (modals, page header, filters, admin table, empty state).
- Rights come from the server; the screen must not show or imply what the person may not do.
- Everything the admin offers is searchable.
- Wording is for researchers: "Reminder", "Group", "Task done", not job types, hashes or ids.
- Undecided: a theme for colours and radii beyond Mantine defaults; a design for participant pages and the mobile app.

## Evidence on Hand
Real screens in `src/app/components/cms/` and the rules in `AGENTS.md` and the SelfHelp concepts repository (`rules.md` section 12). A seeded local test participant (QA P001) exists with sample actions, jobs and group changes. No user research exists; no researchers are available for testing.

## Product Principles
1. Answer the researcher's question first: what happened, what comes next, what did not happen and why.
2. One look: reuse the shared parts; extend them instead of making a second style.
3. Say what the system did in plain words and show the reason next to it, never behind a click.
4. Every state has a place on the screen: waiting, overdue, done, failed, skipped, hidden, empty.
5. Rights and blinding decide what is shown; never guess on the client.

## Accessibility & Inclusion
Accessibility is a default requirement for all admin UI: semantic HTML, a name for every control, visible focus, keyboard use, enough contrast, no meaning by colour alone, announced status and errors, and respected reduced-motion settings. The full list is in `AGENTS.md` ("Accessibility Rules").
