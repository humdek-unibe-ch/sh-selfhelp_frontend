/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Helpers of the least-privilege walk (`e2e/access/least-privilege.spec.ts`).
 *
 * - Personas come from the screen registry by the persona contract of the
 *   backend fixture (`QaBaselineFixture`): one read-only user per distinct
 *   `admin.<area>.read`, `qa.read.<area-with-dashes>@selfhelp.test`, plus
 *   `qa.readupdate@selfhelp.test` and `qa.roleupdate@selfhelp.test`. No list of
 *   screens is copied here.
 * - One write-control matcher (verbs below) used for every screen.
 * - A recorder for every `/api/` response of a walk (400 and 403 fail it).
 */
import { expect, type Locator, type Page } from '@playwright/test';
import {
    ADMIN_SCREENS,
    canOpenAdminScreen,
    type IAdminScreen,
    type TAdminScreenGroup,
} from '../../src/config/admin-screens';
import { PERMISSIONS } from '../../src/types/auth/jwt-payload.types';
import { qaEnv } from './env';

// ---------------------------------------------------------------------------
// Personas
// ---------------------------------------------------------------------------

/** The user of the read/update persona (view bit only on the QA items). */
export const READ_UPDATE_EMAIL = 'qa.readupdate@selfhelp.test';

/**
 * The user of the role-editor persona: `admin.access`, `admin.role.read` and
 * `admin.role.update` and nothing else, so no `admin.permission.read`. It
 * proves the role form works for a role editor (fixture `qa_role_update`).
 */
export const ROLE_UPDATE_EMAIL = 'qa.roleupdate@selfhelp.test';

/** Permissions the role-editor persona holds (contract of `QaBaselineFixture`). */
export const ROLE_UPDATE_PERMISSIONS: ReadonlySet<string> = new Set([
    'admin.access',
    'admin.role.read',
    'admin.role.update',
]);

/** Interviewer: `form.on_behalf`; update on `qa_access_group` (December P10). */
export const INTERVIEWER_EMAIL = 'qa.interviewer@selfhelp.test';

/**
 * Action editor without item grants: `admin.access`, `admin.action.read`,
 * `admin.action.update` (no create, no arms).
 */
export const ACTION_EDITOR_EMAIL = 'qa.actioneditor@selfhelp.test';

/** Permissions the action-editor persona holds (contract of `QaBaselineFixture`). */
export const ACTION_EDITOR_PERMISSIONS: ReadonlySet<string> = new Set([
    'admin.access',
    'admin.action.read',
    'admin.action.update',
]);

/**
 * Blinded coordinator: users and jobs without `admin.action.arms.read`
 * (December P10). Read on `qa_access_group` from the access fixture.
 */
export const BLINDED_EMAIL = 'qa.blinded@selfhelp.test';

/** Permissions the blinded persona holds (route rights only). */
export const BLINDED_PERMISSIONS: ReadonlySet<string> = new Set([
    'admin.access',
    'admin.user.read',
    'admin.scheduled_job.read',
]);

/** Participant the interviewer manages (`qa_access_group`). */
export const PARTICIPANT_EMAIL = 'qa.participant@selfhelp.test';

/** Seeded randomized action the action-read persona may view (arms stay hidden). */
export const BLIND_WALK_ACTION = 'qa_blind_walk';

/**
 * The group both blocks of the seeded randomized action add the participant to
 * (backend `QaAccessPersonaFixture::QA_BLIND_WALK_SECRET_GROUP`). Its name is an
 * arm secret on every job, timeline, history and trigger-log surface (C19).
 */
export const BLIND_WALK_GROUP = 'qa-blind-walk-secret-group';

/** The mail subjects of the two blocks of the seeded randomized action (one per arm). */
export const BLIND_WALK_SUBJECTS = ['qa-blind-walk-secret-a', 'qa-blind-walk-secret-b'] as const;

/** Everything a blinded walk must never read: the subjects of both arms and the arm group. */
export const BLIND_WALK_SECRETS = [...BLIND_WALK_SUBJECTS, BLIND_WALK_GROUP] as const;

/**
 * The first secret of `secrets` that `text` shows, or null. The comparison ignores case:
 * `innerText` applies `text-transform`, and a badge draws a group name in capitals.
 */
export function visibleSecret(text: string, secrets: readonly string[] = BLIND_WALK_SECRETS): string | null {
    const haystack = text.toLowerCase();
    return secrets.find((secret) => haystack.includes(secret.toLowerCase())) ?? null;
}

export interface IReadPersona {
    /** The one read permission it holds besides `admin.access`, e.g. `admin.page_version.read`. */
    permission: string;
    email: string;
    /** Every registry screen that this permission opens, a screen of several read rights (Translations) included. */
    screens: IAdminScreen[];
}

/** True when a caller holding `held` may open `screen` (its one read right, or any one of `read_permissions`). */
export function screenOpensWith(screen: IAdminScreen, held: ReadonlySet<string>): boolean {
    return canOpenAdminScreen(screen, (permission) => held.has(permission));
}

/** `admin.page_version.read` -> `qa.read.page-version@selfhelp.test` (persona contract). */
export function readPersonaEmail(permission: string): string {
    const match = /^admin\.([a-z0-9_]+)\.read$/.exec(permission);
    if (!match) throw new Error(`"${permission}" is not an admin.<area>.read permission`);
    return `qa.read.${match[1].replace(/_/g, '-')}@selfhelp.test`;
}

/** One persona per distinct `admin.<area>.read` of the registry (the dashboard's `admin.access` has none). */
export function readPersonas(): IReadPersona[] {
    const screens = ADMIN_SCREENS as readonly IAdminScreen[];
    const permissions = new Set(screens.map((screen) => screen.read_permission).filter((p) => /^admin\.[a-z0-9_]+\.read$/.test(p)));
    return [...permissions]
        .sort((a, b) => (a < b ? -1 : 1))
        .map((permission) => ({
            permission,
            email: readPersonaEmail(permission),
            screens: screens.filter((screen) => screenOpensWith(screen, new Set([permission]))),
        }));
}

/** Permissions the read/update persona holds (contract): access, every read and update right the web knows. */
export function readUpdatePermissions(): Set<string> {
    const held = new Set<string>(['admin.access']);
    for (const permission of Object.values(PERMISSIONS)) {
        if (/^admin\.[a-z0-9_]+\.(read|update)$/.test(permission)) held.add(permission);
    }
    return held;
}

/** Same password as the other QA personas (`QA_USER_PASSWORD`, default the fixture value). */
export function personaPassword(): string {
    return qaEnv().password;
}

// ---------------------------------------------------------------------------
// Menu
// ---------------------------------------------------------------------------

/** Accordion group heading of a registry group (`AdminNavbar`); the dashboard is a direct link. */
export const MENU_GROUP_LABEL: Record<TAdminScreenGroup, string | null> = {
    dashboard: null,
    'cms-apps': 'CMS Apps',
    pages: 'Pages',
    menus: 'Menus',
    users: 'Users & Access',
    content: 'Content',
    automation: 'Automation',
    system: 'System',
};

/** Every accordion heading the menu can show (CMS Apps brings "App configs" with it). */
export const ALL_MENU_GROUP_LABELS = [
    'CMS Apps',
    'App configs',
    'Pages',
    'Menus',
    'Users & Access',
    'Content',
    'Automation',
    'System',
];

/**
 * The menu entry of a screen. Entries are buttons (the dashboard is a link)
 * named like the screen, except two screens whose entry is not named like
 * them: CMS Apps opens from "All apps", Menus from one entry per menu
 * ("Web header" is always first). Pages lists the pages themselves, so it has
 * no entry of its own (see `pageEntry`).
 */
/**
 * The admin menu (`AdminNavbar`). Not `nav` in general: a page may draw other navigation
 * landmarks (the public header) before it.
 */
export function adminNav(page: Page): Locator {
    return page.getByRole('navigation', { name: 'Admin navigation' });
}

/**
 * Wait until the admin menu is built. `AdminNavbar` sets `aria-busy` while it still waits
 * for the caller's permissions and the page list; until then it shows no groups, and a
 * menu check would report every screen as missing (F430: CI runners are slower).
 */
export async function waitForAdminMenu(page: Page, timeout = 20_000): Promise<void> {
    await expect(adminNav(page)).toHaveAttribute('aria-busy', 'false', { timeout });
}

export function menuEntry(page: Page, screen: IAdminScreen): Locator {
    const nav = adminNav(page);
    if (screen.id === 'dashboard') return nav.getByRole('link', { name: 'Dashboard', exact: true });
    if (screen.id === 'cms-apps') return nav.getByRole('button', { name: 'All apps', exact: true });
    if (screen.id === 'menus') return nav.getByRole('button', { name: 'Web header', exact: true });
    return nav.getByRole('button', { name: screen.label, exact: true });
}

/**
 * Open every collapsed nested list of the menu ("Expand Content Pages",
 * "Expand Configuration", ...); the pages sit inside them.
 */
export async function expandNestedMenuGroups(page: Page): Promise<void> {
    const nav = adminNav(page);
    for (let round = 0; round < 5; round += 1) {
        const closed = nav.getByRole('button', { name: /^Expand /i });
        if ((await closed.count()) === 0) return;
        await closed.first().click();
    }
}

/** The menu entry of one content page (the label is its keyword). */
export function pageEntry(page: Page, keyword: string): Locator {
    return adminNav(page).getByRole('link', { name: keyword, exact: true });
}

/** True when the browser path (after a click) belongs to the screen. */
export function pathBelongsToScreen(screen: IAdminScreen, pathname: string): boolean {
    if (screen.id === 'pages') return pathname.startsWith('/admin/pages/');
    return pathname === screen.path;
}

/** Open the accordion group of a screen (a group closed in the menu hides its entries). */
export async function openMenuGroup(page: Page, screen: IAdminScreen): Promise<void> {
    const label = MENU_GROUP_LABEL[screen.group];
    if (!label) return;
    const control = page.getByRole('button', { name: label, exact: true });
    if ((await control.count()) === 0) return;
    // Expand when closed. If aria-expanded is missing, open only when the leaf is absent.
    const expanded = await control.first().getAttribute('aria-expanded');
    if (expanded === 'false') {
        await control.first().click();
        return;
    }
    if (expanded !== 'true' && (await menuEntry(page, screen).count()) === 0) {
        await control.first().click();
    }
}

/** Menu groups that must not be there: a heading whose screens the persona may not open. */
export async function visibleMenuGroupLabels(page: Page): Promise<string[]> {
    const shown: string[] = [];
    for (const label of ALL_MENU_GROUP_LABELS) {
        if ((await page.getByRole('button', { name: label, exact: true }).count()) > 0) shown.push(label);
    }
    return shown;
}

// ---------------------------------------------------------------------------
// Write controls
// ---------------------------------------------------------------------------

/** Verbs that start the accessible name of a write control (brief P5 step 2). */
export const WRITE_VERBS = [
    'add',
    'new',
    'create',
    'edit',
    'save',
    'delete',
    'remove',
    'upload',
    'import',
    'publish',
    'unpublish',
    'restore',
    'execute',
    'run',
    'clear',
    'invalidate',
    'assign',
    'duplicate',
    'move',
] as const;

export type TWriteVerb = (typeof WRITE_VERBS)[number];

/** Verbs a persona with update (but not create, delete, publish or execute) may still see. */
export const UPDATE_ONLY_ALLOWED_VERBS: readonly TWriteVerb[] = ['edit', 'save', 'assign', 'move'];

export interface IControl {
    /** Accessible name (aria-label, text, title) as the person would read it. */
    name: string;
    /** `button`, `link` or `menuitem`. */
    kind: string;
}

export interface IWriteControlException {
    /** Registry screen id the exception applies to; `*` for every screen. */
    screen: string;
    /** Matched against the normalised (lower case) accessible name. */
    pattern: RegExp;
    /** Why this control is not a write control. */
    reason: string;
}

/**
 * Controls that start with a write verb but write nothing. Keep this list
 * short; every entry says why.
 */
export const WRITE_CONTROL_EXCEPTIONS: readonly IWriteControlException[] = [
    {
        screen: '*',
        pattern: /^clear (all )?(filters?|search|selection|date|value|input)\b/,
        reason: 'resets the on-screen filter, changes no stored data',
    },
    {
        screen: '*',
        pattern: /^run dry run$/,
        reason: 'a dry run writes nothing (C5): it only shows what the planner would do',
    },
    {
        screen: '*',
        pattern: /^edit .+ \([a-z]{2,3}(-[a-z0-9]+)?\)(, translated)?$/,
        reason: 'the language switch of a text editor (`LocaleTabBadges`) chooses the editing language, writes nothing',
    },
];

export interface IWriteControlRight {
    screen: string;
    pattern: RegExp;
    /** The permission of the route this control calls (backend `api-routes.json`). */
    permission: string;
    reason: string;
}

/**
 * Write controls whose route needs a right that the read/update persona holds
 * although the verb says "create" or "delete": these areas have no separate
 * create or delete right, their writes are `admin.<area>.update`. The control
 * is allowed only for a persona that holds `permission`.
 */
export const WRITE_CONTROL_RIGHTS: readonly IWriteControlRight[] = [
    {
        screen: 'languages',
        // Row delete is "Delete <language name>" (admin UI wave); create stays "Add Language".
        pattern: /^(add language|delete )/,
        permission: 'admin.language.update',
        reason: 'POST and DELETE /admin/languages need admin.language.update',
    },
    {
        screen: 'actions',
        pattern: /^new action/,
        permission: 'admin.action.create',
        reason: 'POST /admin/actions needs admin.action.create (delete needs admin.action.delete)',
    },
    {
        screen: 'menus',
        pattern: /^(add existing (child )?page|remove)$/,
        permission: 'admin.navigation.update',
        reason: 'menu item create and delete need admin.navigation.update',
    },
    // Import apply (C12) is "any one of" the item write rights (`TRANSLATIONS_WRITE_PERMISSIONS`); Export stays read-only.
    {
        screen: 'translations',
        pattern: /^import$/,
        permission: 'admin.page.update',
        reason: 'POST /admin/translations/import/apply accepts admin.page.update among the four apply rights',
    },
    {
        screen: 'translations',
        pattern: /^import$/,
        permission: 'admin.action.update',
        reason: 'POST /admin/translations/import/apply accepts admin.action.update among the four apply rights',
    },
    {
        screen: 'translations',
        pattern: /^import$/,
        permission: 'admin.navigation.update',
        reason: 'POST /admin/translations/import/apply accepts admin.navigation.update among the four apply rights',
    },
    {
        screen: 'translations',
        pattern: /^import$/,
        permission: 'admin.data.read',
        reason: 'POST /admin/translations/import/apply accepts admin.data.read among the four apply rights',
    },
    {
        screen: 'translations',
        pattern: /^import$/,
        permission: 'admin.asset.update',
        reason: 'POST /admin/translations/import/apply accepts admin.asset.update (asset texts)',
    },
    {
        screen: 'translations',
        pattern: /^import$/,
        permission: 'admin.text.update',
        reason: 'POST /admin/translations/import/apply accepts admin.text.update (system texts and global values)',
    },
    {
        screen: 'translations',
        pattern: /^publish( selected)?/,
        permission: 'admin.page_version.publish',
        reason: 'Publish on the Translations screen calls the existing page publish route',
    },
];

function normaliseName(name: string): string {
    return name.replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Verb that starts the name, or null. */
export function writeVerbOf(name: string): TWriteVerb | null {
    const n = normaliseName(name);
    for (const verb of WRITE_VERBS) {
        if (new RegExp(`^${verb}\\b`).test(n)) return verb;
    }
    return null;
}

/**
 * The controls of `controls` that are write controls on `screenId`, not
 * counting the `allowedVerbs` (empty for a read-only persona) and the controls
 * whose route right is in `held` (`WRITE_CONTROL_RIGHTS`).
 */
export function matchWriteControls(
    controls: readonly IControl[],
    screenId: string,
    allowedVerbs: readonly TWriteVerb[] = [],
    held: ReadonlySet<string> = new Set(),
): IControl[] {
    return controls.filter((control) => {
        const verb = writeVerbOf(control.name);
        if (!verb || allowedVerbs.includes(verb)) return false;
        const n = normaliseName(control.name);
        if (WRITE_CONTROL_EXCEPTIONS.some((e) => (e.screen === '*' || e.screen === screenId) && e.pattern.test(n))) {
            return false;
        }
        return !WRITE_CONTROL_RIGHTS.some(
            (r) => r.screen === screenId && r.pattern.test(n) && held.has(r.permission),
        );
    });
}

/**
 * Collect the visible, enabled buttons, links and menu items of the screen
 * content (`main`, `aside`), or of `scope` (one table row, one card) when given.
 */
export async function collectControls(page: Page, scope?: Locator): Promise<IControl[]> {
    const handle = scope ? await scope.elementHandle() : null;
    return page.evaluate((scopeElement) => {
        const scope = scopeElement ? [scopeElement] : Array.from(document.querySelectorAll('main, aside'));
        const selector = 'button, a[href], [role="button"], [role="menuitem"], input[type="submit"], input[type="button"]';
        const out: Array<{ name: string; kind: string }> = [];
        const seen = new Set<Element>();
        const nameOf = (el: Element): string => {
            const label = el.getAttribute('aria-label');
            if (label && label.trim()) return label;
            const labelledBy = el.getAttribute('aria-labelledby');
            if (labelledBy) {
                const text = labelledBy
                    .split(/\s+/)
                    .map((id) => document.getElementById(id)?.textContent ?? '')
                    .join(' ')
                    .trim();
                if (text) return text;
            }
            const text = (el as HTMLElement).innerText ?? el.textContent ?? '';
            if (text.trim()) return text;
            if (el instanceof HTMLInputElement && el.value) return el.value;
            const title = el.getAttribute('title') ?? el.querySelector('title')?.textContent ?? '';
            return title;
        };
        for (const root of scope) {
            for (const el of Array.from(root.querySelectorAll(selector))) {
                if (seen.has(el)) continue;
                seen.add(el);
                if (el.getClientRects().length === 0) continue;
                if (getComputedStyle(el).visibility === 'hidden') continue;
                if (el.matches(':disabled')) continue;
                if (el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled')) continue;
                const name = nameOf(el).trim();
                if (!name) continue;
                const role = el.getAttribute('role');
                const kind = role === 'menuitem' ? 'menuitem' : el.tagName === 'A' ? 'link' : 'button';
                out.push({ name, kind });
            }
        }
        return out;
    }, handle);
}

/**
 * Open up to `max` row-action menus (`aria-haspopup="menu"`) of the screen
 * content, read their items, and close them again. A menu only exists in the
 * page while it is open, so a write item inside a kebab is invisible to
 * `collectControls` otherwise.
 */
export async function collectMenuItems(page: Page, max = 3, scope?: Locator): Promise<IControl[]> {
    const triggers: Locator = scope
        ? scope.locator('[aria-haspopup="menu"]:not(:disabled)')
        : page.locator('main [aria-haspopup="menu"]:not(:disabled), aside [aria-haspopup="menu"]:not(:disabled)');
    const total = Math.min(await triggers.count(), max);
    const items: IControl[] = [];
    for (let i = 0; i < total; i += 1) {
        const trigger = triggers.nth(i);
        if (!(await trigger.isVisible())) continue;
        await trigger.click();
        const menu = page.getByRole('menu').first();
        try {
            await menu.waitFor({ state: 'visible', timeout: 2_000 });
        } catch {
            continue;
        }
        const names = await menu.getByRole('menuitem').evaluateAll((els) =>
            els
                .filter((el) => !el.matches(':disabled') && el.getAttribute('aria-disabled') !== 'true' && !el.hasAttribute('data-disabled'))
                .map((el) => ((el as HTMLElement).innerText ?? el.textContent ?? '').trim()),
        );
        for (const name of names) if (name) items.push({ name, kind: 'menuitem' });
        await page.keyboard.press('Escape');
        await menu.waitFor({ state: 'hidden', timeout: 2_000 }).catch(() => undefined);
    }
    return items;
}

// ---------------------------------------------------------------------------
// API recorder
// ---------------------------------------------------------------------------

export interface IApiFailure {
    status: number;
    method: string;
    url: string;
    screen: string;
}

/**
 * A refusal that is part of normal use of a surface: the server answers it on purpose, for example
 * `403 arms_hidden` to a caller who may not see the arms of a randomized action (C19). It is registered with
 * `ApiRecorder.expectRefusal`, listed in the run report, and it must happen.
 */
export interface IExpectedRefusal {
    status: 400 | 403;
    method: string;
    /** Matched against the path, without the query. */
    path: RegExp;
    /** Why the server refuses here; goes into the run report. */
    reason: string;
}

/** An expected refusal that the walk saw. */
export interface IRefusal extends IApiFailure {
    reason: string;
}

/** Streams that never finish; not counted as pending work. */
const LONG_LIVED = ['/api/auth/events', '/api/plugins/events'];

/**
 * A request that is still "in flight" after this long is not work, it is a phantom: the page was torn down
 * (`page.goto` after the sign-in) while it was started, and the browser never reports its end. Counting it made
 * every `settle` of a walk wait for its full timeout (observed: `GET /api/auth/user-data`).
 */
const STALE_REQUEST_MS = 5_000;

/**
 * Records every `/api/` response of a walk. A 400 or 403 is a failure: normal
 * use of a screen the persona may open never provokes either, except the
 * refusals a surface is documented to answer (`expectRefusal`).
 */
export class ApiRecorder {
    /** Name of the screen being walked; goes into every failure line. */
    screen = 'start';
    responses = 0;
    readonly failures: IApiFailure[] = [];
    /** The expected refusals that happened, in order. */
    readonly refusals: IRefusal[] = [];
    /** The `/api/` requests in flight (by request), with their URL and start time for `settle` and its diagnostics. */
    private readonly inFlight = new Map<unknown, { text: string; since: number }>();
    private expected: Array<{ refusal: IExpectedRefusal; matched: number }> = [];
    private unmet: string[] = [];
    /** One line for each `settle` that ran into its timeout (the screen never went quiet), with what was still pending. */
    readonly settleTimeouts: string[] = [];

    /** `staleRequestMs`: how long a request counts as pending before it is taken for a phantom (a unit check lowers it). */
    constructor(private readonly staleRequestMs: number = STALE_REQUEST_MS) {}

    /** Record one response (used by the page listener and by the unit check). */
    record(status: number, method: string, url: string): void {
        const pathname = new URL(url, 'http://localhost').pathname;
        if (!pathname.startsWith('/api/')) return;
        this.responses += 1;
        if (status >= 500) {
            // A server error is never part of normal use and cannot be expected away. Recorded, so a
            // screen that stays empty because its data call failed says why (F430, F432). Not for the
            // live streams: their 5xx says the Mercure hub is unreachable (the access job runs without
            // one), not that a screen's data failed; the page draws without them (F436).
            if (LONG_LIVED.includes(pathname)) return;
            this.failures.push({ status, method, url: `${pathname}${new URL(url, 'http://localhost').search}`, screen: this.screen });
            return;
        }
        if (status === 400 || status === 403) {
            const line = { status, method, url: `${pathname}${new URL(url, 'http://localhost').search}`, screen: this.screen };
            const expectation = this.expected.find(
                (e) => e.refusal.status === status && e.refusal.method === method && e.refusal.path.test(pathname),
            );
            if (expectation) {
                expectation.matched += 1;
                this.refusals.push({ ...line, reason: expectation.refusal.reason });
            } else {
                this.failures.push(line);
            }
        }
    }

    /**
     * Run one surface while `refusal` is expected. The server must refuse at least once while it runs (a surface
     * that is not there, or never asks for its data, does not pass), and a refusal of that kind is not a failure.
     */
    async expectRefusal(refusal: IExpectedRefusal, surface: () => Promise<void>): Promise<void> {
        const expectation = { refusal, matched: 0 };
        this.expected.push(expectation);
        try {
            await surface();
        } finally {
            this.expected = this.expected.filter((e) => e !== expectation);
        }
        if (expectation.matched === 0) {
            this.unmet.push(
                `expected HTTP ${refusal.status} ${refusal.method} ${refusal.path.source} was not answered (screen: ${this.screen}): ${refusal.reason}`,
            );
        }
    }

    attach(page: Page): void {
        const tracked = (url: string): boolean => {
            const pathname = new URL(url).pathname;
            return pathname.startsWith('/api/') && !LONG_LIVED.some((p) => pathname.startsWith(p));
        };
        page.on('request', (request) => {
            if (tracked(request.url())) {
                this.inFlight.set(request, { text: `${request.method()} ${new URL(request.url()).pathname}`, since: Date.now() });
            }
        });
        page.on('requestfinished', (request) => {
            this.inFlight.delete(request);
        });
        page.on('requestfailed', (request) => {
            this.inFlight.delete(request);
        });
        page.on('response', (response) => {
            this.record(response.status(), response.request().method(), response.url());
        });
    }

    /** The requests that are really pending (the phantoms of a torn-down page are left out). */
    private pendingNow(): string[] {
        const now = Date.now();
        return [...this.inFlight.values()].filter((r) => now - r.since < this.staleRequestMs).map((r) => r.text);
    }

    /** Wait until no `/api/` request has been in flight for `quietMs` (a screen has loaded its data). */
    async settle(page: Page, quietMs = 500, timeoutMs = 15_000): Promise<void> {
        const deadline = Date.now() + timeoutMs;
        let quietSince = Date.now();
        while (Date.now() < deadline) {
            if (this.pendingNow().length > 0) quietSince = Date.now();
            else if (Date.now() - quietSince >= quietMs) return;
            await page.waitForTimeout(100);
        }
        this.settleTimeouts.push(`${this.screen}: busy for ${timeoutMs} ms: ${this.pendingNow().join(', ') || 'requests kept restarting'}`);
    }

    /** One line per failure (and per expected refusal that did not happen), for the end-of-walk report. */
    describeFailures(): string[] {
        return [...this.failures.map((f) => `HTTP ${f.status} ${f.method} ${f.url} (screen: ${f.screen})`), ...this.unmet];
    }

    /** One line per expected refusal that happened, for the run report. */
    describeRefusals(): string[] {
        return this.refusals.map((r) => `HTTP ${r.status} ${r.method} ${r.url} (screen: ${r.screen}): ${r.reason}`);
    }
}
