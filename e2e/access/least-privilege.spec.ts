/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Least-privilege walk (F239, task `2026-11-19-access-check-tooling`).
 *
 * Seeded restricted personas (backend `QaBaselineFixture`) sign in through the
 * real login form and open every admin screen from the menu. The walk fails on:
 *   - a menu that shows a screen the persona may not open, or misses one it may;
 *   - a visible, enabled write control (add, edit, delete, ...) without its
 *     right, on the screen or in a row-action menu;
 *   - any `/api/` answer 400 or 403 during normal use.
 *
 * Personas come from the screen registry (`src/config/admin-screens.ts`) by the
 * persona contract, see `e2e/utils/access.ts`:
 *   - one read-only persona per distinct `admin.<area>.read`;
 *   - `qa.readupdate`: every read and update right, the view bit only on the QA
 *     items (page `qa-feedback`, group `qa_access_group`);
 *   - `qa.roleupdate`: `admin.role.read` and `admin.role.update` only (no
 *     `admin.permission.read`); it opens the role form from the Roles screen.
 *   - December P10: `qa.actioneditor` (action read+update, no grants),
 *     `qa.interviewer` (`form.on_behalf`), `qa.blinded` (users+jobs, no arms).
 *
 * Screens are opened by clicking the menu entry, never by URL: the only
 * `page.goto` of the walk is `/admin` after the sign-in (the interviewer walk
 * also opens `/qa-entries` for the on-behalf picker).
 *
 * One test per persona; the problems of one persona are collected and reported
 * together at the end. Run: `npm run test:access` (needs the QA stack).
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { ADMIN_SCREENS, type IAdminScreen } from '../../src/config/admin-screens';
import {
    ACTION_EDITOR_EMAIL,
    ACTION_EDITOR_PERMISSIONS,
    ApiRecorder,
    BLINDED_EMAIL,
    BLINDED_PERMISSIONS,
    BLIND_WALK_ACTION,
    BLIND_WALK_GROUP,
    BLIND_WALK_SECRETS,
    INTERVIEWER_EMAIL,
    MENU_GROUP_LABEL,
    PARTICIPANT_EMAIL,
    READ_UPDATE_EMAIL,
    ROLE_UPDATE_EMAIL,
    ROLE_UPDATE_PERMISSIONS,
    UPDATE_ONLY_ALLOWED_VERBS,
    collectControls,
    collectMenuItems,
    expandNestedMenuGroups,
    matchWriteControls,
    menuEntry,
    openMenuGroup,
    pageEntry,
    pathBelongsToScreen,
    personaPassword,
    readPersonaEmail,
    readPersonas,
    readUpdatePermissions,
    screenOpensWith,
    visibleMenuGroupLabels,
    visibleSecret,
    waitForAdminMenu,
    writeVerbOf,
    type IControl,
    type TWriteVerb,
} from '../utils/access';
import { loginAs } from '../utils/loginAs';
import { qaEnv } from '../utils/env';
import { ARMS_HIDDEN_EXPLANATION, ARMS_HIDDEN_TEXT } from '../../src/utils/api-error-texts';

const SCREENS = ADMIN_SCREENS as readonly IAdminScreen[];
const MENU_SCREENS = SCREENS.filter((s) => s.in_menu);

// ---------------------------------------------------------------------------
// The helpers' own checks (no stack needed)
// ---------------------------------------------------------------------------

/** The filter card of a list screen starts folded: open it with the Filters button when it is closed. */
async function openFilters(page: Page): Promise<void> {
    const toggle = page.getByRole('button', { name: /^Filters/ });
    if ((await toggle.getAttribute('aria-expanded')) === 'false') {
        await toggle.click();
    }
}

/** Origin (and other optional columns) start hidden: tick them in the Columns menu when needed. */
async function showTableColumn(page: Page, label: string): Promise<void> {
    await page.getByRole('button', { name: /^Columns/ }).click();
    const checkbox = page.getByRole('group', { name: 'Show columns' }).getByRole('checkbox', { name: label });
    if (!(await checkbox.isChecked())) {
        await checkbox.click();
    }
    await page.keyboard.press('Escape');
}

test.describe('access walk helpers', () => {
    test('persona emails follow the persona contract', () => {
        expect(readPersonaEmail('admin.page_version.read')).toBe('qa.read.page-version@selfhelp.test');
        expect(readPersonaEmail('admin.section.read')).toBe('qa.read.section@selfhelp.test');
        const emails = readPersonas().map((p) => p.email);
        expect(emails).toContain('qa.read.section@selfhelp.test');
        expect(emails).not.toContain(READ_UPDATE_EMAIL);
        expect(new Set(emails).size).toBe(emails.length);
    });

    test('a persona opens every screen its one read right opens, Translations by any one of its read rights', () => {
        const screensOf = (permission: string) => readPersonas().find((p) => p.permission === permission)?.screens.map((s) => s.id) ?? [];
        expect(screensOf('admin.text.read')).toEqual(expect.arrayContaining(['system-texts', 'translations']));
        expect(screensOf('admin.action.read')).toEqual(expect.arrayContaining(['actions', 'translations']));
        expect(screensOf('admin.user.read')).not.toContain('translations');
        const translations = SCREENS.find((s) => s.id === 'translations')!;
        expect(screenOpensWith(translations, new Set(['admin.asset.read']))).toBe(true);
        expect(screenOpensWith(translations, new Set(['admin.group.read']))).toBe(false);
    });

    test('the language switch of a text editor is not a write control', () => {
        const controls = [
            { name: 'Edit Deutsch (Schweiz) (de-CH)', kind: 'button' },
            { name: 'Edit English (GB) (en-GB), translated', kind: 'button' },
            { name: 'Edit text', kind: 'button' },
        ];
        expect(matchWriteControls(controls, 'system-texts').map((c) => c.name)).toEqual(['Edit text']);
    });

    test('the matcher names write verbs and spares filter resets', () => {
        expect(writeVerbOf('Add language')).toBe('add');
        expect(writeVerbOf('  DELETE   group ')).toBe('delete');
        expect(writeVerbOf('Unpublish')).toBe('unpublish');
        expect(writeVerbOf('Running jobs')).toBeNull();
        expect(writeVerbOf('News')).toBeNull();
        const controls = [
            { name: 'Create Group', kind: 'button' },
            { name: 'Edit group', kind: 'button' },
            { name: 'Clear filters', kind: 'button' },
            { name: 'View members', kind: 'menuitem' },
        ];
        expect(matchWriteControls(controls, 'groups').map((c) => c.name)).toEqual(['Create Group', 'Edit group']);
        const allowed: TWriteVerb[] = ['edit'];
        expect(matchWriteControls(controls, 'groups', allowed).map((c) => c.name)).toEqual(['Create Group']);
    });

    test('a create or delete control whose route needs a right the persona holds is not a problem; without the right it is', () => {
        const controls = [
            { name: 'Add language', kind: 'button' },
            { name: 'Delete English (GB)', kind: 'button' },
            { name: 'Create Group', kind: 'button' },
        ];
        const held = new Set(['admin.language.update']);
        expect(matchWriteControls(controls, 'languages', [], held).map((c) => c.name)).toEqual(['Create Group']);
        expect(matchWriteControls(controls, 'languages', [], new Set()).map((c) => c.name)).toEqual([
            'Add language',
            'Delete English (GB)',
            'Create Group',
        ]);
        // The exception is tied to its screen.
        expect(matchWriteControls([{ name: 'Add language', kind: 'button' }], 'groups', [], held)).toHaveLength(1);
    });

    test('the scan sees an enabled write button and a write item inside a row-action menu, not a disabled one', async ({
        page,
    }) => {
        await page.setContent(`
            <main>
              <button>Add language</button>
              <button disabled>Delete language</button>
              <button aria-label="Edit row">pencil</button>
              <button style="display:none">Save hidden</button>
              <a href="/x">Open</a>
              <button aria-haspopup="menu" id="kebab" aria-label="More actions">...</button>
              <div id="host"></div>
            </main>
            <script>
              document.getElementById('kebab').addEventListener('click', () => {
                document.getElementById('host').innerHTML =
                  '<div role="menu"><button role="menuitem">Delete group</button><button role="menuitem" disabled>Remove</button></div>';
              });
              document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') document.getElementById('host').innerHTML = '';
              });
            </script>`);
        const visible = matchWriteControls(await collectControls(page), 'test').map((c) => c.name);
        expect(visible.sort()).toEqual(['Add language', 'Edit row']);
        const inMenus = matchWriteControls(await collectMenuItems(page), 'test').map((c) => c.name);
        expect(inMenus).toEqual(['Delete group']);
    });

    test('the recorder fails on 400, 403 and 5xx of /api/ and ignores everything else', () => {
        const recorder = new ApiRecorder();
        recorder.screen = 'Languages';
        recorder.record(200, 'GET', 'http://127.0.0.1:3100/api/admin/languages');
        recorder.record(403, 'POST', 'http://127.0.0.1:3100/api/admin/languages');
        recorder.record(400, 'GET', 'http://127.0.0.1:3100/api/admin/pages?x=1');
        recorder.record(404, 'GET', 'http://127.0.0.1:3100/api/admin/missing');
        recorder.record(403, 'GET', 'http://127.0.0.1:3100/_next/static/x.js');
        recorder.record(500, 'GET', 'http://127.0.0.1:3100/api/auth/user-data');
        recorder.record(500, 'GET', 'http://127.0.0.1:3100/_next/data/x.json');
        // The live streams answer 503 when no Mercure hub runs (the CI access job); not a screen failure (F436).
        recorder.record(503, 'GET', 'http://127.0.0.1:3100/api/auth/events');
        recorder.record(503, 'GET', 'http://127.0.0.1:3100/api/plugins/events');
        expect(recorder.responses).toBe(7);
        expect(recorder.describeFailures()).toEqual([
            'HTTP 403 POST /api/admin/languages (screen: Languages)',
            'HTTP 400 GET /api/admin/pages?x=1 (screen: Languages)',
            'HTTP 500 GET /api/auth/user-data (screen: Languages)',
        ]);
    });

    test('an expected refusal is listed and not failed; one that never comes fails the walk; outside its surface it fails again', async () => {
        const history = {
            status: 403,
            method: 'GET',
            path: /\/api\/admin\/actions\/\d+\/history$/,
            reason: 'arms_hidden of a randomized action',
        } as const;
        const recorder = new ApiRecorder();
        recorder.screen = 'Actions (Versions)';
        await recorder.expectRefusal(history, async () => {
            recorder.record(403, 'GET', 'http://127.0.0.1:3100/api/admin/actions/7/history');
            recorder.record(403, 'GET', 'http://127.0.0.1:3100/api/admin/actions/7/compare');
        });
        expect(recorder.describeRefusals()).toEqual([
            'HTTP 403 GET /api/admin/actions/7/history (screen: Actions (Versions)): arms_hidden of a randomized action',
        ]);
        expect(recorder.describeFailures()).toEqual(['HTTP 403 GET /api/admin/actions/7/compare (screen: Actions (Versions))']);

        const silent = new ApiRecorder();
        silent.screen = 'Scheduled Jobs (history)';
        await silent.expectRefusal(history, async () => {
            silent.record(200, 'GET', 'http://127.0.0.1:3100/api/admin/actions/7/history');
        });
        expect(silent.describeFailures()).toHaveLength(1);
        expect(silent.describeFailures()[0]).toContain('was not answered (screen: Scheduled Jobs (history))');

        silent.record(403, 'GET', 'http://127.0.0.1:3100/api/admin/actions/7/history');
        expect(silent.describeFailures()).toHaveLength(2);
    });

    test('a request that never reports its end does not keep a screen busy; a pending one does until it ends', async () => {
        const handlers = new Map<string, (arg: unknown) => void>();
        const fakePage = {
            on: (event: string, handler: (arg: unknown) => void) => {
                handlers.set(event, handler);
            },
            waitForTimeout: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
        } as unknown as Page;
        const request = (path: string) => ({ url: () => `http://127.0.0.1:3100${path}`, method: () => 'GET' });
        const recorder = new ApiRecorder(300); // a request counts as pending for 300 ms, then it is a phantom
        recorder.attach(fakePage);

        // The page was torn down while this request started: no `requestfinished`, no `requestfailed`, ever.
        handlers.get('request')?.(request('/api/auth/user-data'));
        const phantomStart = Date.now();
        await recorder.settle(fakePage, 50, 5_000);
        expect(Date.now() - phantomStart, 'the phantom stops counting after its stale time').toBeLessThan(2_000);
        expect(recorder.settleTimeouts).toEqual([]);

        // A request that is really pending keeps the screen busy until it finishes.
        const real = request('/api/admin/users');
        handlers.get('request')?.(real);
        setTimeout(() => handlers.get('requestfinished')?.(real), 150);
        const realStart = Date.now();
        await recorder.settle(fakePage, 50, 5_000);
        expect(Date.now() - realStart, 'a pending request is waited for').toBeGreaterThanOrEqual(150);
        expect(recorder.settleTimeouts).toEqual([]);
    });

    test('a secret is found whatever its case (a badge draws a group name in capitals)', () => {
        expect(visibleSecret('Groups SUBJECT QA-BLIND-WALK-SECRET-GROUP')).toBe('qa-blind-walk-secret-group');
        expect(visibleSecret('Subject: qa-blind-walk-secret-a')).toBe('qa-blind-walk-secret-a');
        expect(visibleSecret('Group change by a randomized action')).toBeNull();
        expect(visibleSecret('QA-BLIND-WALK-SECRET-GROUP', ['qa-blind-walk-secret-a'])).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// The walk
// ---------------------------------------------------------------------------

interface IWalkResult {
    walked: string[];
    notes: string[];
}

/** Sign in, land on `/admin`, and start recording. */
async function startWalk(page: Page, email: string, recorder: ApiRecorder): Promise<void> {
    recorder.attach(page);
    recorder.screen = 'sign-in';
    await loginAs(page, email, personaPassword(), qaEnv().loginKeyword);
    recorder.screen = 'dashboard';
    await page.goto('/admin');
    await waitForAdminMenu(page);
    await recorder.settle(page);
}

/** Open every group that has a heading (a closed group hides its entries). */
async function openAllMenuGroups(page: Page): Promise<void> {
    for (const screen of MENU_SCREENS) await openMenuGroup(page, screen);
}

/**
 * The menu shows exactly the screens that `held` (a set of read permissions) opens
 * (`canOpenAdminScreen`: Translations opens on any one of its read rights) and
 * their group headings. Pages lists pages, not a link to `/admin/pages`, so for
 * it only the group heading is compared.
 */
async function assertMenu(page: Page, held: ReadonlySet<string>, problems: string[]): Promise<void> {
    await openAllMenuGroups(page);
    for (const screen of MENU_SCREENS) {
        const allowed = screenOpensWith(screen, held);
        if (screen.id === 'pages') continue;
        const rights = (screen.read_permissions ?? [screen.read_permission]).join(' or ');
        const present = (await menuEntry(page, screen).count()) > 0;
        if (allowed && !present) problems.push(`menu: "${screen.label}" is missing (${rights} held)`);
        if (!allowed && present) problems.push(`menu: "${screen.label}" is shown without ${rights}`);
    }
    const expectedGroups = new Set<string>();
    for (const screen of MENU_SCREENS) {
        if (!screenOpensWith(screen, held)) continue;
        const label = MENU_GROUP_LABEL[screen.group];
        if (label) expectedGroups.add(label);
        if (screen.group === 'cms-apps') expectedGroups.add('App configs');
    }
    const shown = await visibleMenuGroupLabels(page);
    for (const label of shown) {
        if (!expectedGroups.has(label)) problems.push(`menu: group "${label}" is shown, no screen of it may be opened`);
    }
    for (const label of expectedGroups) {
        if (!shown.includes(label)) problems.push(`menu: group "${label}" is missing`);
    }
}

/** What one scan of a screen or a dialog found. */
interface IScan {
    /** Enabled controls seen, the items of row-action menus included. */
    controls: number;
    /** The write controls among them that the persona may not see (each one is also a problem). */
    write: IControl[];
}

/** Write controls (on the screen and in row-action menus) not allowed for the persona. */
async function scanScreen(
    page: Page,
    screenId: string,
    allowedVerbs: readonly TWriteVerb[],
    label: string,
    problems: string[],
    held: ReadonlySet<string> = new Set(),
    scope?: Locator,
): Promise<IScan> {
    const controls = await collectControls(page, scope);
    const items = await collectMenuItems(page, scope ? 5 : 3, scope);
    const write = [
        ...matchWriteControls(controls, screenId, allowedVerbs, held),
        ...matchWriteControls(items, screenId, allowedVerbs, held),
    ];
    for (const control of write) {
        problems.push(`${label}: write control shown without its right: ${control.kind} "${control.name}"`);
    }
    return { controls: controls.length + items.length, write };
}

/** The scan as the run log and the report print it. */
function describeScan(scan: IScan): string {
    return `${scan.controls} enabled controls, ${scan.write.length} write`;
}

/** Open one screen from the menu and scan it. Returns true when the screen was opened and scanned. */
async function openFromMenuAndScan(
    page: Page,
    recorder: ApiRecorder,
    screen: IAdminScreen,
    allowedVerbs: readonly TWriteVerb[],
    problems: string[],
    result: IWalkResult,
    held: ReadonlySet<string> = new Set(),
): Promise<boolean> {
    if (screen.id === 'pages') {
        // The Pages entry is a heading over the page list, not a link to a screen.
        result.notes.push('Pages: heading only (pages are opened one by one)');
        return false;
    }
    await openMenuGroup(page, screen);
    let link = menuEntry(page, screen).first();
    if ((await link.count()) === 0) {
        // Accordion panels can unmount when closed after a navigation; force the group open once.
        const groupLabel = MENU_GROUP_LABEL[screen.group];
        if (groupLabel) {
            const control = page.getByRole('button', { name: groupLabel, exact: true }).first();
            if ((await control.count()) > 0) await control.click();
            await recorder.settle(page);
            link = menuEntry(page, screen).first();
        }
    }
    if ((await link.count()) === 0) {
        problems.push(`${screen.label}: no menu entry to open it from`);
        return false;
    }
    recorder.screen = screen.label;
    await link.click();
    try {
        await page.waitForURL((url) => pathBelongsToScreen(screen, url.pathname), { timeout: 20_000 });
    } catch {
        problems.push(`${screen.label}: clicking the menu entry did not open ${screen.path} (now at ${new URL(page.url()).pathname})`);
        return false;
    }
    await recorder.settle(page);
    const scan = await scanScreen(page, screen.id, allowedVerbs, screen.label, problems, held);
    result.walked.push(`${screen.label} [${describeScan(scan)}]`);
    return true;
}

function summarise(email: string, recorder: ApiRecorder, result: IWalkResult): void {
    const refusals = recorder.describeRefusals();
    // eslint-disable-next-line no-console -- the walk summary (screens and surfaces walked, controls, refusals) is the evidence of a run
    console.log(
        `[access] ${email}: screens and surfaces walked: ${result.walked.join('; ') || 'none'}; ` +
            `/api/ responses checked: ${recorder.responses}; ` +
            `expected refusals: ${refusals.length ? refusals.join(' | ') : 'none'}` +
            (result.notes.length ? `; notes: ${result.notes.join('; ')}` : '') +
            (recorder.settleTimeouts.length ? `; screens that never went quiet: ${recorder.settleTimeouts.join(' | ')}` : ''),
    );
}

function assertNoProblems(problems: string[], recorder: ApiRecorder): void {
    const all = [...problems, ...recorder.describeFailures()];
    expect(all, `\n${all.join('\n')}\n`).toEqual([]);
}

test.describe('least privilege: one read-only persona per area', () => {
    test.setTimeout(240_000);

    for (const persona of readPersonas()) {
        test(`${persona.email} (${persona.permission}) sees and opens only its own screens`, async ({ page }) => {
            const recorder = new ApiRecorder();
            const problems: string[] = [];
            const result: IWalkResult = { walked: [], notes: [] };
            const held = new Set<string>(['admin.access', persona.permission]);

            await startWalk(page, persona.email, recorder);
            await assertMenu(page, held, problems);

            // The dashboard first (opens with `admin.access`), then each screen of this area.
            recorder.screen = 'Dashboard';
            await scanScreen(page, 'dashboard', [], 'Dashboard', problems, held);
            result.walked.push('Dashboard');
            for (const screen of persona.screens.filter((s) => s.in_menu)) {
                await openFromMenuAndScan(page, recorder, screen, [], problems, result, held);
            }
            if (persona.screens.every((s) => !s.in_menu)) {
                result.notes.push(`${persona.screens.map((s) => s.label).join(', ')}: not in the menu, opened from elsewhere`);
            }

            summarise(persona.email, recorder, result);
            assertNoProblems(problems, recorder);
        });
    }
});

test.describe('least privilege: read and update, view grant only on the QA items', () => {
    test.setTimeout(480_000);

    test(`${READ_UPDATE_EMAIL} sees every screen and no write control its rights do not allow`, async ({ page }) => {
        const recorder = new ApiRecorder();
        const problems: string[] = [];
        const result: IWalkResult = { walked: [], notes: [] };
        const heldPermissions = readUpdatePermissions();
        const heldReads = new Set<string>(['admin.access', ...SCREENS.map((s) => s.read_permission)]);

        await startWalk(page, READ_UPDATE_EMAIL, recorder);
        await assertMenu(page, heldReads, problems);

        for (const screen of MENU_SCREENS) {
            if (screen.id === 'dashboard') {
                recorder.screen = 'Dashboard';
                await scanScreen(page, 'dashboard', UPDATE_ONLY_ALLOWED_VERBS, 'Dashboard', problems, heldPermissions);
                result.walked.push('Dashboard');
                continue;
            }
            // Pages are opened one by one below (the QA page).
            if (screen.id === 'pages') continue;
            const opened = await openFromMenuAndScan(
                page,
                recorder,
                screen,
                UPDATE_ONLY_ALLOWED_VERBS,
                problems,
                result,
                heldPermissions,
            );

            // Groups: the persona holds `admin.group.update` but only the view bit on the QA group (rule 4.11).
            if (opened && screen.id === 'groups') {
                const row = page.getByRole('row', { name: /qa_access_group/ });
                if ((await row.count()) === 0) {
                    problems.push('Groups: the QA group "qa_access_group" is not listed although the persona holds its view grant');
                } else {
                    await scanScreen(page, 'groups', [], 'Groups (qa_access_group)', problems, heldPermissions, row.first());
                    result.walked.push('Groups (qa_access_group)');
                }
            }
        }

        // Pages: the persona holds `admin.page.update` but only the view grant on `qa-feedback` (F234).
        const pagesScreen = SCREENS.find((s) => s.id === 'pages');
        if (!pagesScreen) throw new Error('registry has no pages screen');
        await openMenuGroup(page, pagesScreen);
        await expandNestedMenuGroups(page);
        const pageLink = pageEntry(page, 'qa-feedback').first();
        // The nested list opens with a short animation and the page list loads on its own request.
        await pageLink.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
        if ((await pageLink.count()) === 0) {
            problems.push('Pages: the QA page "qa-feedback" is not in the menu although the persona holds its view grant');
        } else {
            recorder.screen = 'Pages (qa-feedback)';
            await pageLink.click();
            await page.waitForURL((url) => url.pathname === '/admin/pages/qa-feedback', { timeout: 20_000 });
            await recorder.settle(page);
            result.walked.push('Pages (qa-feedback)');
            const banner = page.getByText('You can view this page but not change it.');
            if (!(await banner.isVisible().catch(() => false))) {
                problems.push('Pages (qa-feedback): the read-only banner is not shown for a view-only grant');
            }
            await scanScreen(page, 'pages', [], 'Pages (qa-feedback)', problems, heldPermissions);
        }

        summarise(READ_UPDATE_EMAIL, recorder, result);
        assertNoProblems(problems, recorder);
    });
});

test.describe('least privilege: a role editor without the permission catalogue right', () => {
    test.setTimeout(240_000);

    test(`${ROLE_UPDATE_EMAIL} opens the role form with permission names and edits only the roles it holds`, async ({ page }) => {
        const recorder = new ApiRecorder();
        const problems: string[] = [];
        const result: IWalkResult = { walked: [], notes: [] };
        const rolesScreen = SCREENS.find((s) => s.id === 'roles');
        if (!rolesScreen) throw new Error('registry has no roles screen');
        const heldReads = new Set<string>(['admin.access', rolesScreen.read_permission]);

        await startWalk(page, ROLE_UPDATE_EMAIL, recorder);
        await assertMenu(page, heldReads, problems);

        // Roles from the menu, never by URL.
        const opened = await openFromMenuAndScan(
            page,
            recorder,
            rolesScreen,
            UPDATE_ONLY_ALLOWED_VERBS,
            problems,
            result,
            ROLE_UPDATE_PERMISSIONS,
        );
        expect(opened, 'the Roles screen opens from the menu').toBe(true);

        const search = page.getByRole('textbox', { name: 'Search roles' });
        const roleRow = async (name: string): Promise<Locator> => {
            // The list filters when the filter is applied, not while typing; the filter card starts folded.
            await openFilters(page);
            await search.fill(name);
            await page.getByRole('button', { name: 'Apply Filters' }).click();
            await recorder.settle(page);
            const row = page.getByRole('row', { name: new RegExp(`(^|\\s)${name}(\\s|$)`) }).first();
            await row.waitFor({ state: 'visible', timeout: 15_000 });
            await recorder.settle(page);
            return row;
        };

        // A role it holds in full: the edit dialog opens and names every permission.
        recorder.screen = 'Roles (edit qa_read_role)';
        const held = await roleRow('qa_read_role');
        await held.getByRole('button', { name: /^Edit / }).click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor({ state: 'visible', timeout: 15_000 });
        await recorder.settle(page);
        const boxes = dialog.getByRole('checkbox');
        await expect(boxes.first()).toBeVisible({ timeout: 15_000 });
        const names = (await boxes.evaluateAll((els) =>
            els.map((el) => el.getAttribute('aria-label') ?? (el as HTMLInputElement).labels?.[0]?.textContent ?? ''),
        )).map((name) => name.trim());
        if (names.length === 0) problems.push('Roles (edit qa_read_role): the form shows no permission boxes');
        for (const name of names) {
            if (name === '' || /^\d+$/.test(name)) problems.push(`Roles (edit qa_read_role): a permission box is named "${name}" (no name, only an id)`);
        }
        const ticked = dialog.getByRole('checkbox', { name: /\(admin\.role\.read\)/ });
        if (!(await ticked.isChecked().catch(() => false))) {
            problems.push('Roles (edit qa_read_role): admin.role.read is not shown ticked by name');
        }
        result.walked.push('Roles (edit qa_read_role)');
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await dialog.waitFor({ state: 'hidden', timeout: 10_000 });

        // A role it does not hold in full (qa_read_update has every read and update right): no enabled edit (can_update).
        recorder.screen = 'Roles (qa_read_update)';
        const above = await roleRow('qa_read_update');
        await expect(above.getByRole('button', { name: /^Edit / })).toBeDisabled();
        result.walked.push('Roles (qa_read_update, edit disabled)');

        summarise(ROLE_UPDATE_EMAIL, recorder, result);
        assertNoProblems(problems, recorder);
    });
});

/**
 * Fail when any seeded arm secret appears on the page (C19 blinding): in the text the person reads (whatever its
 * case, a badge draws a name in capitals) or in a field (a read-only JSON box holds its text in a field).
 */
async function assertNoArmSecrets(
    page: Page,
    label: string,
    problems: string[],
    secrets: readonly string[] = BLIND_WALK_SECRETS,
    scope?: Locator,
): Promise<void> {
    // The whole page, or one dialog (the page behind a dialog may show names that are not the dialog's business).
    const read = scope
        ? scope.evaluate((root) =>
              [
                  (root as HTMLElement).innerText,
                  ...Array.from(root.querySelectorAll('input, textarea')).map((el) => (el as HTMLInputElement | HTMLTextAreaElement).value ?? ''),
              ].join('\n'),
          )
        : page.evaluate(() =>
              [
                  document.body.innerText,
                  ...Array.from(document.querySelectorAll('input, textarea')).map((el) => (el as HTMLInputElement | HTMLTextAreaElement).value ?? ''),
              ].join('\n'),
          );
    const text = await read.catch(() => '');
    for (const secret of secrets) {
        if (visibleSecret(text, [secret])) {
            problems.push(`${label}: arm secret "${secret}" is visible without admin.action.arms.read`);
        }
    }
}

/**
 * A surface that is on screen: wait for its data, scan its controls for write controls, check it for arm secrets
 * and list it as walked (with the controls it showed). `scope` limits the scan to one dialog.
 */
async function checkSurface(
    page: Page,
    recorder: ApiRecorder,
    surface: { label: string; screenId: string; scope?: Locator },
    problems: string[],
    result: IWalkResult,
    held: ReadonlySet<string>,
    secrets: readonly string[] = BLIND_WALK_SECRETS,
): Promise<void> {
    await recorder.settle(page);
    const scan = await scanScreen(page, surface.screenId, [], surface.label, problems, held, surface.scope);
    await assertNoArmSecrets(page, surface.label, problems, secrets, surface.scope);
    result.walked.push(`${surface.label} [${describeScan(scan)}]`);
}

/** Close the open dialog (its Close button, or Escape) and wait until it is gone. */
async function closeDialog(page: Page, recorder: ApiRecorder): Promise<void> {
    const dialog = page.getByRole('dialog');
    const close = dialog.getByRole('button', { name: 'Close' }).first();
    if ((await close.count()) > 0) await close.click();
    else await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden({ timeout: 10_000 });
    await recorder.settle(page);
}

/**
 * Open the accordion items of a dialog (the transactions of a job) one after the other and run `afterOpen` on each
 * (the accordion shows one item at a time, so each text is on the page only while its item is open). Returns the
 * number of items.
 */
async function openEachAccordionItem(dialog: Locator, afterOpen: () => Promise<void>): Promise<number> {
    const controls = dialog.locator('[data-accordion-control]');
    const total = await controls.count();
    for (let index = 0; index < total; index += 1) {
        const control = controls.nth(index);
        if ((await control.getAttribute('aria-expanded')) !== 'true') await control.click();
        await expect(control, `transaction ${index + 1} of ${total} opens`).toHaveAttribute('aria-expanded', 'true');
        await afterOpen();
    }
    return total;
}

/** The record ref (`record:<id>@v<n>`) a trigger-log row names ("Record 13, version 1"). */
async function recordRefOfTriggerLog(dialog: Locator): Promise<string> {
    const cell = dialog.getByText(/Record \d+, version \d+/).first();
    await expect(cell, 'the trigger log lists the record of the seeded action').toBeVisible({ timeout: 20_000 });
    const match = /Record (\d+), version (\d+)/.exec((await cell.innerText()) ?? '');
    if (!match) throw new Error('the trigger log names no record');
    return `record:${match[1]}@v${match[2]}`;
}

/** `403 arms_hidden` on the history of an action: what a caller without `admin.action.arms.read` gets (C19). */
const HISTORY_REFUSED = {
    status: 403,
    method: 'GET',
    path: /\/api\/admin\/actions\/\d+\/history$/,
    reason: 'C19: the version history of a randomized action answers 403 arms_hidden without admin.action.arms.read',
} as const;

/**
 * `403 arms_hidden` on the detail of an action: how the trigger log and the dry run learn that the arms are hidden
 * (`useActionArmsBlinded`, C10: the list rows do not say whether an action is randomized, the detail answers it).
 */
const DETAIL_PROBE_REFUSED = {
    status: 403,
    method: 'GET',
    path: /\/api\/admin\/actions\/\d+$/,
    reason: 'C10: the dialog learns that the action is randomized from the 403 arms_hidden of its detail',
} as const;

test.describe('least privilege: December action editor without grants', () => {
    test.setTimeout(240_000);

    test(`${ACTION_EDITOR_EMAIL} opens Actions with update verbs only and no item grants`, async ({ page }) => {
        const recorder = new ApiRecorder();
        const problems: string[] = [];
        const result: IWalkResult = { walked: [], notes: [] };
        const actionsScreen = SCREENS.find((s) => s.id === 'actions');
        if (!actionsScreen) throw new Error('registry has no actions screen');
        const heldReads = new Set<string>(['admin.access', actionsScreen.read_permission]);

        await startWalk(page, ACTION_EDITOR_EMAIL, recorder);
        await assertMenu(page, heldReads, problems);

        const opened = await openFromMenuAndScan(
            page,
            recorder,
            actionsScreen,
            UPDATE_ONLY_ALLOWED_VERBS,
            problems,
            result,
            ACTION_EDITOR_PERMISSIONS,
        );
        expect(opened, 'the Actions screen opens from the menu').toBe(true);

        // No create right and no item grants: no New action, no row of the seeded action.
        if ((await page.getByRole('button', { name: /new action/i }).count()) > 0) {
            problems.push('Actions: "New action" is shown without admin.action.create');
        }
        if ((await page.getByText(BLIND_WALK_ACTION, { exact: true }).count()) > 0) {
            problems.push('Actions: the seeded action is listed although the persona has no view grant');
        }
        result.notes.push('action list empty without item grants (expected)');

        summarise(ACTION_EDITOR_EMAIL, recorder, result);
        assertNoProblems(problems, recorder);
    });
});

/** The reads of the blinded coordinator: what its menu shows (Groups is not there, it has no admin.group.read). */
const BLINDED_MENU_READS = new Set<string>(['admin.access', 'admin.user.read', 'admin.scheduled_job.read']);

/** The secrets of the seeded randomized action without its arm group: the Users table lists the group names of a user the caller may see, the arm group included (limit of C19/F350, decided 2026-11-29). */
const SECRETS_WITHOUT_GROUP = BLIND_WALK_SECRETS.filter((secret) => secret !== BLIND_WALK_GROUP);

function screenById(id: string): IAdminScreen {
    const screen = SCREENS.find((s) => s.id === id);
    if (!screen) throw new Error(`registry has no ${id} screen`);
    return screen;
}

/** The detail dialog of one job row (row-action menu, "View Details"), once its sections have loaded. */
async function openJobDetail(page: Page, recorder: ApiRecorder, row: Locator): Promise<Locator> {
    await row.getByRole('button', { name: 'Job actions' }).click();
    await page.getByRole('menuitem', { name: 'View Details' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Transactions', { exact: true }), 'the job detail loads its sections').toBeVisible({ timeout: 20_000 });
    await recorder.settle(page);
    return dialog;
}

test.describe('least privilege: December action reader sees a blinded randomized action', () => {
    test.setTimeout(240_000);

    test(`${readPersonaEmail('admin.action.read')} opens versions, trigger log and dry run of the seeded randomized action with the arms hidden`, async ({
        page,
    }) => {
        const email = readPersonaEmail('admin.action.read');
        const recorder = new ApiRecorder();
        const problems: string[] = [];
        const result: IWalkResult = { walked: [], notes: [] };
        const held = new Set<string>(['admin.access', 'admin.action.read']);

        await startWalk(page, email, recorder);
        await assertMenu(page, held, problems);

        const opened = await openFromMenuAndScan(page, recorder, screenById('actions'), [], problems, result, held);
        expect(opened, 'the Actions screen opens from the menu').toBe(true);
        await assertNoArmSecrets(page, 'Actions (list)', problems);

        // The seeded action is listed, its content is hidden, and it cannot be edited.
        const row = page.getByRole('row', { name: new RegExp(BLIND_WALK_ACTION) });
        await expect(row, `the seeded action ${BLIND_WALK_ACTION} is listed for the action-read persona`).toHaveCount(1, { timeout: 20_000 });
        await expect(row.getByText(ARMS_HIDDEN_TEXT), 'the content column says that the arms are hidden').toBeVisible();
        const edit = row.getByRole('button', { name: /^Edit / });
        if ((await edit.count()) > 0) await expect(edit, 'Edit is not usable without admin.action.arms.read').toBeDisabled();

        // Versions: the history of a randomized action is refused (403 arms_hidden). The dialog opens, says so, and
        // offers nothing to compare (the compare control lives in the history it cannot load).
        recorder.screen = 'Actions (Versions)';
        await recorder.expectRefusal(HISTORY_REFUSED, async () => {
            await row.getByRole('button', { name: /^Versions of / }).click();
            const dialog = page.getByRole('dialog');
            await expect(dialog.getByText(ARMS_HIDDEN_EXPLANATION), 'the history dialog explains that the arms are hidden').toBeVisible({ timeout: 20_000 });
            await expect(dialog.getByRole('checkbox'), 'no version can be picked for a compare').toHaveCount(0);
            await expect(dialog.getByRole('button', { name: /compare/i }), 'there is no compare control').toHaveCount(0);
            await checkSurface(page, recorder, { label: 'Actions (Versions and compare, refused with the arms-hidden text)', screenId: 'actions', scope: dialog }, problems, result, held);
            await closeDialog(page, recorder);
        });

        // Trigger log: the log of the seeded record opens; its outcome names no arm and no block. The dialog learns
        // that the arms are hidden from the 403 of the action's detail (expected, listed in the run log).
        recorder.screen = 'Actions (Trigger log)';
        let recordRef = '';
        await recorder.expectRefusal(DETAIL_PROBE_REFUSED, async () => {
            await row.getByRole('button', { name: /^Trigger log of / }).click();
            const logDialog = page.getByRole('dialog');
            recordRef = await recordRefOfTriggerLog(logDialog);
            await logDialog.getByRole('button', { name: 'Expand outcome' }).first().click();
            await expect(logDialog.getByText(/arm: hidden \(randomized\)/i), 'the outcome shows the arm as hidden').toBeVisible({ timeout: 20_000 });
            await expect(logDialog.getByText(ARMS_HIDDEN_EXPLANATION), 'the outcome explains that the blocks are hidden').toBeVisible();
            await checkSurface(page, recorder, { label: 'Actions (Trigger log, outcome opened)', screenId: 'actions', scope: logDialog }, problems, result, held);
            await closeDialog(page, recorder);
        });

        // Dry run: behind the row "More actions" menu; with the record of the trigger log it answers with the neutral outcome.
        recorder.screen = 'Actions (Dry run)';
        await recorder.expectRefusal(DETAIL_PROBE_REFUSED, async () => {
            await row.getByRole('button', { name: /^More actions for / }).click();
            await page.getByRole('menuitem', { name: 'Dry run' }).click();
            const dryRun = page.getByRole('dialog');
            await dryRun.getByRole('textbox', { name: 'Record ref' }).fill(recordRef);
            await dryRun.getByRole('button', { name: 'Run dry run' }).click();
            await expect(dryRun.getByText(ARMS_HIDDEN_EXPLANATION), `the dry run of ${recordRef} answers with the neutral outcome`).toBeVisible({ timeout: 20_000 });
            await expect(dryRun.getByText(/arm: hidden \(randomized\)/i)).toBeVisible();
            await checkSurface(page, recorder, { label: `Actions (Dry run of ${recordRef})`, screenId: 'actions', scope: dryRun }, problems, result, held);
            await closeDialog(page, recorder);
        });

        await assertNoArmSecrets(page, 'Actions (list, after the dialogs)', problems);
        summarise(email, recorder, result);
        assertNoProblems(problems, recorder);
    });
});

test.describe('least privilege: December blinded coordinator', () => {
    test.setTimeout(480_000);

    test(`${BLINDED_EMAIL} opens jobs with their transactions, calendar, attention, timeline and membership history with the arms hidden`, async ({
        page,
    }) => {
        const recorder = new ApiRecorder();
        const problems: string[] = [];
        const result: IWalkResult = { walked: [], notes: [] };
        // No admin.group.read: Groups is not in the menu. The brief's screen list is covered across all P10 personas.
        await startWalk(page, BLINDED_EMAIL, recorder);
        await assertMenu(page, BLINDED_MENU_READS, problems);

        // ---- Scheduled Jobs: the list, the details of both jobs of the randomized block with their transactions, the history link
        const jobsOpened = await openFromMenuAndScan(page, recorder, screenById('scheduled-jobs'), [], problems, result, BLINDED_PERMISSIONS);
        expect(jobsOpened, 'the Scheduled Jobs screen opens from the menu').toBe(true);

        // Origin holds "Job 0" / "Job 1" and the action name; the Columns menu starts with it hidden.
        await showTableColumn(page, 'Origin');

        const taskRow = page.getByRole('row').filter({ hasText: 'Job 0' });
        await expect(taskRow, 'the done task job (the group change) of the randomized block is listed').toHaveCount(1, { timeout: 20_000 });
        await expect(taskRow.getByText(ARMS_HIDDEN_TEXT).first(), 'the list hides the description of the job').toBeVisible();
        await assertNoArmSecrets(page, 'Scheduled Jobs (list)', problems);

        recorder.screen = 'Scheduled Jobs (task job detail)';
        const taskDialog = await openJobDetail(page, recorder, taskRow);
        await expect(taskDialog.getByText(ARMS_HIDDEN_TEXT).first(), 'the detail hides the arm of the job').toBeVisible();
        await expect(taskDialog.getByText(/add_group/i).first(), 'the detail is the one of the group task').toBeVisible();
        const taskTransactions = await openEachAccordionItem(taskDialog, () => assertNoArmSecrets(page, 'Scheduled Jobs (task job transaction)', problems, BLIND_WALK_SECRETS, taskDialog));
        expect(taskTransactions, 'the task job lists transactions to open').toBeGreaterThan(0);
        await checkSurface(page, recorder, { label: `Scheduled Jobs (task job detail, ${taskTransactions} transactions opened one by one)`, screenId: 'scheduled-jobs', scope: taskDialog }, problems, result, BLINDED_PERMISSIONS);
        await closeDialog(page, recorder);

        // The queued mail waits a month: widen the date range to find it (filters start folded).
        recorder.screen = 'Scheduled Jobs (queued mail job)';
        await openFilters(page);
        await page.getByRole('textbox', { name: 'Date From' }).fill('');
        await page.getByRole('textbox', { name: 'Date To' }).fill('');
        await page.getByRole('button', { name: /apply filters/i }).click();
        await recorder.settle(page);
        const mailRow = page.getByRole('row').filter({ hasText: 'Job 1' });
        await expect(mailRow, 'the queued mail job of the randomized block is listed').toHaveCount(1, { timeout: 20_000 });
        await expect(mailRow.getByText(ARMS_HIDDEN_TEXT).first(), 'the list hides the subject of the mail').toBeVisible();
        await assertNoArmSecrets(page, 'Scheduled Jobs (list, all dates)', problems);
        const mailDialog = await openJobDetail(page, recorder, mailRow);
        await expect(mailDialog.getByText(ARMS_HIDDEN_TEXT).first(), 'the detail hides the subject and the body of the mail').toBeVisible();
        const mailTransactions = await openEachAccordionItem(mailDialog, () => assertNoArmSecrets(page, 'Scheduled Jobs (queued mail job transaction)', problems, BLIND_WALK_SECRETS, mailDialog));
        expect(mailTransactions, 'the mail job lists transactions to open').toBeGreaterThan(0);
        await checkSurface(page, recorder, { label: `Scheduled Jobs (queued mail job detail, ${mailTransactions} transactions opened one by one)`, screenId: 'scheduled-jobs', scope: mailDialog }, problems, result, BLINDED_PERMISSIONS);
        await closeDialog(page, recorder);

        // The origin of a job names its action. Without admin.action.read the history of the action cannot be opened,
        // so the name is plain text and no link to the history is offered.
        recorder.screen = 'Scheduled Jobs (origin of a job)';
        await expect(mailRow.getByText(new RegExp(`${BLIND_WALK_ACTION} \\(v\\d+\\)`)), 'the origin names the action and its version').toBeVisible();
        await expect(page.getByRole('button', { name: /^Open history for action/ }), 'no history link without admin.action.read').toHaveCount(0);
        result.walked.push('Scheduled Jobs (origin of a job: action name as plain text, no history link)');

        // ---- Jobs Calendar: the done task job is drawn without its description
        const calendarOpened = await openFromMenuAndScan(page, recorder, screenById('scheduled-jobs-calendar'), [], problems, result, BLINDED_PERMISSIONS);
        expect(calendarOpened, 'the Jobs Calendar opens from the menu').toBe(true);
        await expect(page.getByText(ARMS_HIDDEN_TEXT).first(), 'the calendar draws the job of the randomized block neutrally').toBeVisible({ timeout: 20_000 });
        await assertNoArmSecrets(page, 'Jobs Calendar (month)', problems);

        // ---- Needs Attention: the screen opens with both lists
        const attentionOpened = await openFromMenuAndScan(page, recorder, screenById('attention'), [], problems, result, BLINDED_PERMISSIONS);
        expect(attentionOpened, 'the Needs Attention screen opens from the menu').toBe(true);
        await expect(page.getByRole('tab', { name: 'Open' }), 'the open list is there').toBeVisible();
        await checkSurface(page, recorder, { label: 'Needs Attention (open items)', screenId: 'attention' }, problems, result, BLINDED_PERMISSIONS);
        await page.getByRole('tab', { name: 'Resolved' }).click();
        await checkSurface(page, recorder, { label: 'Needs Attention (resolved items)', screenId: 'attention' }, problems, result, BLINDED_PERMISSIONS);

        // ---- Users: the participant, its disabled write controls, the timeline (also with the action filter), the membership history
        const usersOpened = await openFromMenuAndScan(page, recorder, screenById('users'), [], problems, result, BLINDED_PERMISSIONS);
        expect(usersOpened, 'the Users screen opens from the menu').toBe(true);
        await openFilters(page);
        await page.getByRole('textbox', { name: /search users/i }).fill('QA Participant');
        await page.getByRole('button', { name: /apply filters/i }).click();
        await recorder.settle(page);
        const userRow = page.getByRole('row', { name: /QA Participant|qa\.participant/i }).first();
        await expect(userRow, 'the participant of the randomized action is listed for the blinded persona').toBeVisible({ timeout: 20_000 });
        // The web has no read-only user detail: Edit is the only way to a detail, and it is not usable without update.
        await expect(userRow.getByRole('button', { name: 'Edit user' }), 'Edit user is disabled for a read-only persona').toBeDisabled();
        await expect(userRow.getByRole('button', { name: /^(un)?block user$/i }), 'Block user is disabled for a read-only persona').toBeDisabled();
        await checkSurface(page, recorder, { label: 'Users (list, user row without usable write controls)', screenId: 'users' }, problems, result, BLINDED_PERMISSIONS, SECRETS_WITHOUT_GROUP);

        recorder.screen = 'Users (timeline)';
        await userRow.getByRole('link', { name: 'Timeline' }).click();
        await page.waitForURL(/\/admin\/users\/\d+\/timeline/, { timeout: 20_000 });
        await expect(page.getByText('Group change by a randomized action'), 'the group change of the randomized block shows the neutral text').toBeVisible({ timeout: 20_000 });
        await expect(page.getByText('Email planned'), 'the planned mail of the randomized block is on the timeline').toBeVisible();
        await checkSurface(page, recorder, { label: 'Users (timeline)', screenId: 'users' }, problems, result, BLINDED_PERMISSIONS);

        // The action filter is a server filter (`action_id`): only the jobs of the action stay.
        recorder.screen = 'Users (timeline, action filter)';
        await openFilters(page);
        await page.getByRole('combobox', { name: 'Action' }).click();
        await page.getByRole('option', { name: BLIND_WALK_ACTION }).click();
        await page.getByRole('button', { name: 'Apply Filters' }).click();
        await recorder.settle(page);
        await expect(page.getByText('Email planned'), 'the jobs of the action stay with the filter on').toBeVisible({ timeout: 20_000 });
        await expect(page.getByText('Group change by a randomized action'), 'the filter leaves only the events of the action').toHaveCount(0, { timeout: 20_000 });
        await checkSurface(page, recorder, { label: 'Users (timeline, action filter on)', screenId: 'users' }, problems, result, BLINDED_PERMISSIONS);
        await page.goBack();
        await recorder.settle(page);

        recorder.screen = 'Users (membership history)';
        await page.getByRole('row', { name: /QA Participant|qa\.participant/i }).first().getByRole('button', { name: 'Membership history' }).click();
        const history = page.getByRole('dialog');
        await expect(history.getByText('Group change by a randomized action'), 'the membership history shows the group change of the randomized block neutrally').toBeVisible({ timeout: 20_000 });
        await checkSurface(page, recorder, { label: 'Users (membership history)', screenId: 'users', scope: history }, problems, result, BLINDED_PERMISSIONS);
        await closeDialog(page, recorder);

        result.notes.push('Users: the web has no read-only user detail (Edit is disabled without update); the row, timeline and membership history are the user surfaces');
        result.notes.push('Users: the table lists the group names of a user the caller may see, the arm group included (limit of C19/F350, decided 2026-11-29); every other name of the randomized action is checked');
        summarise(BLINDED_EMAIL, recorder, result);
        assertNoProblems(problems, recorder);
    });
});

test.describe('least privilege: December interviewer (on behalf, no admin menu)', () => {
    test.setTimeout(240_000);

    test(`${INTERVIEWER_EMAIL} has no admin screens and can open the on-behalf picker on qa-entries`, async ({
        page,
    }) => {
        const recorder = new ApiRecorder();
        const problems: string[] = [];
        const result: IWalkResult = { walked: [], notes: [] };

        recorder.attach(page);
        recorder.screen = 'sign-in';
        await loginAs(page, INTERVIEWER_EMAIL, personaPassword(), qaEnv().loginKeyword);

        // Probe /admin without treating the expected 403s as walk failures (no admin.access).
        recorder.screen = 'admin gate';
        await page.goto('/admin');
        await recorder.settle(page);
        const nav = page.locator('nav').first();
        if (await nav.isVisible().catch(() => false)) {
            for (const label of ['Actions', 'Users', 'Scheduled Jobs', 'Assets', 'Roles', 'Data Browser']) {
                if ((await nav.getByRole('button', { name: label, exact: true }).count()) > 0) {
                    problems.push(`admin: menu shows "${label}" without admin rights`);
                }
            }
        } else {
            result.notes.push('admin: no nav (expected without admin.access)');
        }
        result.walked.push('admin gate');
        // Drop 403/400 recorded while probing the admin shell without admin.access.
        recorder.failures.splice(0, recorder.failures.length);

        recorder.screen = 'qa-entries (on behalf)';
        await page.goto('/qa-entries');
        await expect(page.locator('body')).toBeVisible({ timeout: 20_000 });
        await recorder.settle(page);
        // The picker lives on the form (modal for the Entries list), not on the empty list.
        const addEntry = page.getByRole('button', { name: /add entry/i }).first();
        if ((await addEntry.count()) === 0) {
            problems.push('qa-entries: Add entry is missing');
        } else {
            await addEntry.click();
            await recorder.settle(page);
            const picker = page.getByTestId('on-behalf-picker');
            if (!(await picker.isVisible().catch(() => false))) {
                problems.push('qa-entries: on-behalf picker is missing for the interviewer');
            } else {
                const trigger = page.getByTestId('on-behalf-trigger');
                if ((await trigger.count()) > 0) {
                    await trigger.click();
                    await recorder.settle(page);
                    const participant = page.getByText(/QA Participant/i).first();
                    if (!(await participant.isVisible().catch(() => false))) {
                        problems.push(`qa-entries: managed list does not show ${PARTICIPANT_EMAIL}`);
                    } else {
                        await participant.click();
                        await recorder.settle(page);
                        const saving = page.getByTestId('on-behalf-saving-for');
                        if (!(await saving.isVisible().catch(() => false))) {
                            problems.push('qa-entries: "Saving for …" is not shown after picking the participant');
                        }
                    }
                }
                result.walked.push('qa-entries (on behalf)');
            }
        }

        summarise(INTERVIEWER_EMAIL, recorder, result);
        assertNoProblems(problems, recorder);
    });
});

test.describe('least privilege: December user reader opens timeline', () => {
    test.setTimeout(240_000);

    test(`${readPersonaEmail('admin.user.read')} opens Users and a participant timeline from the menu`, async ({
        page,
    }) => {
        const recorder = new ApiRecorder();
        const problems: string[] = [];
        const result: IWalkResult = { walked: [], notes: [] };
        const usersScreen = SCREENS.find((s) => s.id === 'users');
        if (!usersScreen) throw new Error('registry has no users screen');
        const held = new Set<string>(['admin.access', 'admin.user.read']);

        await startWalk(page, readPersonaEmail('admin.user.read'), recorder);
        await assertMenu(page, held, problems);

        const opened = await openFromMenuAndScan(page, recorder, usersScreen, [], problems, result, held);
        expect(opened, 'the Users screen opens from the menu').toBe(true);

        await openFilters(page);
        const search = page.getByRole('textbox', { name: /search users/i });
        if ((await search.count()) > 0) {
            await search.fill('QA Participant');
            const apply = page.getByRole('button', { name: /apply filters/i });
            if ((await apply.count()) > 0) await apply.click();
            await recorder.settle(page);
        }
        const row = page.getByRole('row', { name: /QA Participant|qa\.participant/i }).first();
        if ((await row.count()) === 0) {
            problems.push('Users: qa.participant is not listed for the user-read persona');
        } else {
            const timeline = row.getByRole('button', { name: 'Timeline' }).or(row.getByRole('link', { name: 'Timeline' }));
            if ((await timeline.count()) === 0) {
                problems.push('Users: Timeline control is missing');
            } else {
                recorder.screen = 'Users (timeline)';
                await timeline.first().click();
                await page.waitForURL(/\/admin\/users\/\d+\/timeline/, { timeout: 20_000 }).catch(() => undefined);
                await recorder.settle(page);
                result.walked.push('Users (timeline)');
            }
        }

        summarise(readPersonaEmail('admin.user.read'), recorder, result);
        assertNoProblems(problems, recorder);
    });
});

