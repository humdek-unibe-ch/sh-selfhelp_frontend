# End-to-end test profiles

Audience: Frontend developers and testers.
Status: active.
Applies to: SelfHelp2 Next.js frontend.
Last verified: 2026-12-10 (access walk: screens by `canOpenAdminScreen`, the language switch exception; earlier: kept-alive stack isolated from the profile runs; exclusive start, honest stop, console-rule self-test; profile build excludes `.next/dev`).
Source of truth: `scripts/e2e-stack.mjs` (`PROFILES`, `up`, `down`), `scripts/e2e-stack-lifecycle.mjs`, `scripts/e2e-stack-shared.mjs`, `scripts/test-dev.mjs`, `e2e/utils/shots.ts`, `package.json`, `e2e/`.

Every Playwright suite runs through one harness, `scripts/e2e-stack.mjs`. It starts the test services, resets the test database, starts the backend and the built frontend, runs the suite and stops everything again. A profile is a spec folder plus one line in `PROFILES` plus one npm script. For a quick look at a screen while you work, the same harness also keeps a stack alive between runs (next section).

| Profile | Command | Folder | What it proves |
| --- | --- | --- | --- |
| golden | `npm run test:golden` | `e2e/golden` | The form → action → job golden flow |
| a11y | `npm run test:a11y` | `e2e/a11y` | axe-core accessibility |
| visual | `npm run test:visual` | `e2e/visual` | Visual regression against the committed Linux baselines |
| admin | `node scripts/e2e-stack.mjs admin` | `e2e/admin` | Admin screens |
| plugin | `node scripts/e2e-stack.mjs plugin` | none yet (`PROFILES` names a folder that has no specs) | Plugin host flows |
| access | `npm run test:access` | `e2e/access` | Least privilege: restricted people see and open only what their rights allow |

Overrides (ports, external stack, skipping steps) are listed at the top of `scripts/e2e-stack.mjs`. The backend is found at `SELFHELP_BACKEND_DIR`, else the sibling `../sh-selfhelp_backend`. If port 3000 is taken (for example by `next dev`), set `SELFHELP_E2E_FRONTEND_PORT`.

Workers: the `access` profile always runs one Playwright worker, and the `golden` profile does on Windows. The backend of the stack there is the single-threaded `php -S`, which answers one request at a time; the default of about nine workers makes sign-ins, saves and live notices time out, and a failing test of a serial group hides the tests after it (the run then reports many "did not run", F325). Elsewhere the backend serves four requests at once and CI sets one worker, so Playwright's own default applies. `-- --workers=N` after the profile overrides the choice.

## The access profile (least-privilege walk)

`e2e/access/least-privilege.spec.ts` signs in as the seeded restricted QA personas (backend `QaBaselineFixture` and `QaAccessPersonaFixture`; password from `QA_USER_PASSWORD`) through the real login form:

- One read-only person per distinct `admin.<area>.read` of the screen registry (`src/config/admin-screens.ts`): `qa.read.<area-with-dashes>@selfhelp.test`.
- `qa.readupdate@selfhelp.test`: every read and update right, the view bit only on the QA page `qa-feedback` and the QA group `qa_access_group`.

For each person the walk opens `/admin` (the only `page.goto`), waits until the admin menu is built (`AdminNavbar` sets `aria-busy` on its `Admin navigation` landmark while it still waits for the person's rights and the page list; F430), checks that the menu shows exactly the screens the person may open (`canOpenAdminScreen`: the screen's read right, and for Translations any one of its read rights, so every person with one of them also walks Translations), opens every one of them by clicking its menu entry, and fails when

- a screen is in the menu without its read right, or missing with it;
- a visible, enabled write control is shown without its right (one matcher in `e2e/utils/access.ts`: the verbs add, new, create, edit, save, delete, remove, upload, import, publish, unpublish, restore, execute, run, clear, invalidate, assign, duplicate, move; row-action menus are opened and read too). Exceptions are listed with their reason in `WRITE_CONTROL_EXCEPTIONS` (filter resets, the dry run, the "Edit <language> (<locale>)" language switch of a text editor) and `WRITE_CONTROL_RIGHTS`;
- the read/update person sees an edit control on the view-only page or group (F234, rule 4.11);
- any `/api/` answer is 400 or 403 during normal use, or 5xx at any time (the failure names the URL, the method and the screen). A 5xx cannot be expected away: a screen that stays empty because its data call failed says so (F430, F432). The live streams (`/api/auth/events`, `/api/plugins/events`) are the exception: the CI job runs no Mercure hub, so they answer 503, which says nothing about the screen (F436).

The problems of one person are collected and reported together at the end of that person's test.

## Test database

The harness uses the database in `DATABASE_URL` when it is set (CI sets it to its MySQL 8.0 service). When it is not set (a developer machine), the harness starts `ci_mysql` of the backend's `docker-compose.migration.yml` (MySQL 8.0, strict `sql_mode`, port 3320, data in memory) and uses it, never the server named in the backend's `.env.test.local`: a local server with an empty `sql_mode` accepts writes that CI refuses (F432). With `SELFHELP_E2E_SKIP_DOCKER=1` the harness starts nothing, so `ci_mysql` must already run. Symfony's test doctrine config appends `_test` (and `TEST_TOKEN` when set) to that database name. On a developer machine a profile run uses `…/selfhelp_e2e_gate` (final schema `selfhelp_e2e_gate_test`) and the kept-alive stack `…/selfhelp_e2e` (`selfhelp_e2e_test`), so the two never share a schema.

## Fixture plugins (golden / plugin profiles)

The golden and plugin profiles install every backend `tests/fixtures/plugins/*/scripts/install-qa-fixture.mjs` before `php -S` starts (skip with `SELFHELP_E2E_SKIP_FIXTURE_PLUGINS=1`; uninstall again on exit unless `SELFHELP_E2E_KEEP_FIXTURE_PLUGINS=1`). Install runs under `APP_ENV=dev` (unsigned reviewed plugins), so the harness sets `SELFHELP_QA_LIVE_DATABASE_URL` to the final test schema name (suite `DATABASE_URL` plus the doctrine `_test` suffix). The path is lowercase `fixtures`, matching git, so Linux CI finds the scripts.

After the servers stop, the profile run and `e2e:down` leave the backend's caches usable (F543): they delete `var/cache/test` and `var/cache/dev` before the uninstall (a container compiled while the plugin was installed names classes that the uninstall removes), delete `var/cache/dev` again afterwards and run `php bin/console cache:clear --env=test --no-debug`. Afterwards `TEST_TOKEN=sl2t APP_DEBUG=0 python concepts/tools/ci-env.py sh-selfhelp_backend -- php bin/console about --env=test --no-debug` works without a manual cache clear. The uninstall of `sh2-qa-live` still prints `[ERROR] Handling "…UninstallPluginMessage" failed: Class "Humdek\QaLiveBundle\QaLiveCatalogue" not found`; the operation has already succeeded then (the bundle list and the lock file are clean), so the harness carries on.

## The kept-alive QA stack (`e2e:up`, `test:dev`, `e2e:down`)

A profile run builds the frontend and starts everything for each run, which is too slow for a loop of "change a screen, look at it". Three commands keep one stack alive instead:

| Command | What it does |
| --- | --- |
| `npm run e2e:up` | Starts the test services, resets and seeds the test database, starts the backend (`php -S` + harness router, `APP_ENV=test`) on port **8100** and `next dev` on port **3100**, warms them up and returns. It runs no Playwright. `-- --with-fixture-plugins` also installs the backend's fixture plugins; `-- --reset` stops a running stack and starts it again on a fresh database. It reports "up" only for a stack whose backend health and frontend answer. A second or simultaneous `e2e:up` starts nothing and says "already running" (exit 0) once that stack answers. |
| `npm run test:dev -- <specs>` | Runs the given spec files against that stack, without any reset. Without the state file it exits 1 with "start the QA stack: `npm run e2e:up`". A frontend edit shows in the next run: `next dev` recompiles it, nothing is restarted. |
| `npm run e2e:down` | Stops only what `e2e:up` started (read from the state file or, for a start that did not finish, from `runner.json`; a process whose number was reused by another program is left alone), checks that those processes ended and their ports are free, removes the fixture plugins it installed from the stack's backend copy and deletes the state file. It works from another terminal and when the processes are already gone. Docker stays up unless `SELFHELP_E2E_STOP_DOCKER=1` (and then only when no profile run uses it). |

### Side by side with a profile run

The kept-alive stack and the profile runs (`test:golden`, `test:a11y`, …) own separate mutable resources, so you can start, use and stop either one in any order while the other runs; neither touches the other:

| Resource | Profile run (PR gate, as CI) | Kept-alive stack |
| --- | --- | --- |
| Ports | backend 8000, frontend 3000 | backend 8100, frontend 3100 |
| Database (final schema) | `selfhelp_e2e_gate_test` | `selfhelp_e2e_test` (the name it always had) |
| Redis (test Redis, host port 6380) | database 0 (the backend's env file) | database 5, emptied at start (`SELFHELP_E2E_QUICK_REDIS_URL`) |
| Live-sync hub (test Mercure, shared container) | topic prefix of the env file | topic prefix `https://selfhelp.app/e2e-quick` (`SELFHELP_E2E_QUICK_TOPIC_PREFIX`), so a notice of one never reaches pages of the other |
| Backend tree, Symfony cache, plugin files, real-hub flag | the backend checkout (`SELFHELP_BACKEND_DIR`) | its own copy, `../.e2e-quick/backend` next to the repositories (`SELFHELP_E2E_QUICK_BACKEND_DIR`), copied from the checkout at every start, leaving out `var`, `.git`, `node_modules`, `uploads`, `plugin-artifacts` and the plugin install files (the first copy takes about a minute) |
| Fixture plugins | installed into the checkout (golden, plugin) and removed at the end | only with `-- --with-fixture-plugins`, into the copy |
| Next output | `next build` + `next start` in `.next` | `next dev` in `.next/dev` (generated route types in `.next/dev/types` are removed only when no dev server runs) |
| Owned processes | its own servers | its runner, servers and the processes that hold its ports |

With `DATABASE_URL` set (CI) a profile run uses that URL, as before. Your edits stay visible: the frontend is not copied (`next dev` recompiles); an edit in the backend checkout shows in the kept-alive stack after the next `e2e:up --reset` (the copy is refreshed at every start, and the backend runs with `opcache.validate_timestamps=0`, as before). The Docker test services (MySQL, Redis, Mercure) are shared containers; a profile run's `SELFHELP_E2E_STOP_DOCKER=1` leaves them up while the other stack still uses them.

`.e2e-stack/state.json` (git-ignored) holds `backendUrl`, `frontendUrl`, `mercureUrl`, `database`, `startedAt`, `fixturePlugins`, `pids` (`runner`, `backend`, `frontend`, and `backendServer` / `frontendServer`, the processes that hold the ports) and, for the people who read it, `backendDir`, `redisUrl` and `mercureTopicPrefix`; `.e2e-stack/up.log` and the server logs sit next to it. `test:dev` runs one Playwright worker on Windows (single-threaded `php -S`).

### Start, stop, failure and cleanup

- **One runner at a time.** The detached runner of `e2e:up` first binds the loopback port `3199` (`SELFHELP_E2E_LOCK_PORT`) as a mutex before it changes anything; the operating system frees it however the runner ends, so there is no stale lock file. Starts that arrive while a runner holds it change nothing: they wait for that runner's stack and report it only if it answers. Docker bring-up is serialised the same way (port `3198`). A start from a second terminal during a start is safe.
- **A start that failed or crashed.** When a start fails, the runner stops what it started and writes `.e2e-stack/failure.json` (reason, what is left, retry command); `e2e:up` prints it. When the runner itself is killed, `.e2e-stack/runner.json` still names its processes and the ports: run `npm run e2e:down`, or just `npm run e2e:up`, which cleans those leftovers first (processes, fixture plugins) and refuses to continue if it cannot.
- **A stop that could not finish.** `e2e:down` exits 0 only when every recorded process is gone, its ports are free and the fixture plugins are out of the stack's copy. Otherwise it exits 1, names what is left (including the process that holds a port, when it is not ours: it is never killed), keeps `state.json` / `runner.json`, writes `failure.json` and says to run `npm run e2e:down` again after fixing the cause.
- **A port held by another program.** `e2e:up` stops before it changes anything and names the holder (`frontend port 127.0.0.1:3100 is already in use by …`). Choose other ports with `SELFHELP_E2E_FRONTEND_PORT` / `SELFHELP_E2E_BACKEND_PORT`; `test:dev` reads the URLs from the state file.
- **Cleanup of the copy.** `../.e2e-quick/backend` is disposable: delete it any time the stack is down.

`next dev` writes route types into `.next/dev/types`, which `tsconfig.json` includes; a dev server killed while it writes leaves a broken file and the next `next build` fails with "Failed to type check". `e2e:down` deletes that folder when no dev server runs, and a profile run does it before its own build when no kept-alive stack is running. A profile build never reads that folder: the harness writes `tsconfig.e2e-build.json` (a copy of `tsconfig.json` with `.next/dev` excluded, ignored by git) and `next.config.mjs` builds with it when `SELFHELP_E2E_TSCONFIG` names it. Next 16 is meant to skip `.next/dev/types` in `next build` itself, but on Windows its path filter never matches, so a profile started beside a running kept-alive stack failed its build without this.

## Pictures and the console-error rule

`e2e/utils/shots.ts` exports the `test` and `expect` to use in a journey spec that shows screens:

- `const shots = pageShots(page)` right after the page is open; `await shots.take('<check id>', 'desktop' | 'phone', '<state>')` waits until the page is settled and, only when `SELFHELP_E2E_SHOTS` names a folder, saves `<check-id>-<size>-<state>.png` there (full page; names in lower case, letters and digits joined by dashes). Sizes: desktop 1440×900, phone 375×812; the window size is put back afterwards. The `next dev` "N" badge is hidden in the picture. Without the variable nothing is written.
- A console error or an uncaught page error of a page that has `pageShots` fails the test when it ends and names the message, unless it is in `CONSOLE_ALLOWLIST` (each entry carries the reason; today only the 401 of `/api/auth/user-data` for a visitor).
- `runId(label)` (`e2e/utils/runId.ts`) returns a name that is unique for this run, for records a spec creates.

Example: `e2e/auth/authenticated-redirects.spec.ts` takes both sizes of five states. `e2e/shots/shots-helper.spec.ts` tests the helper itself: it starts a separate Playwright run (`e2e/shots/console-rule.fixture.config.ts`, with output in the temp folder) of `e2e/shots/console-rule.fixture.ts`, which logs a console error, throws an uncaught page error, fails for an unrelated reason and stays clean, and reads that run's JSON report. The self-test is red when the helper stops capturing the message, stops failing the test at its end, names the wrong message, or blames a failure that is not a console error (checked by turning each of capture and enforcement off). The fixture file does not match Playwright's spec pattern, so no normal run picks it up; none of its output lands in the repository, so `npm run headers:check` is clean right after the self-test (`license-check-and-add-config.json` also ignores `test-results`, `playwright-report`, `.e2e-stack` and `shots`). `SELFHELP_E2E_SHOTS=<folder> npm run test:dev -- e2e/auth/authenticated-redirects.spec.ts`.

Before a pull request, run the suites with the Node major of the workflows (`setup-node`, 22) and against the backend commit CI will use: the e2e workflows check out the pushed backend branch of the same name (else `main`), not your local checkout (workspace `concepts/commands/testing.md` section 8).

CI: `.github/workflows/e2e-access.yml` runs the profile on pull requests that touch admin screens, the registry, the walk or the harness. Related checks: the route contract test (`src/config/__tests__/api-route-contract.test.ts`) compares the web's route rights with the backend's route table.
