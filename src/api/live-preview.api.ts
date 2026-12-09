/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Non-backend network helpers for the CMS live-preview shell.
 *
 * The `version.json` probe and the editor-route warm-up are not Symfony API
 * calls, but rule 1.4c still requires every network call to go through
 * `src/api/`.
 *
 * @module api/live-preview.api
 */

/**
 * Probe `<origin>/version.json` of a mobile-preview candidate (cache bypass).
 */
export async function fetchMobilePreviewVersion(origin: string): Promise<Response> {
    return fetch(`${origin}/version.json`, { cache: 'no-store' });
}

/**
 * Best-effort same-origin GET that warms the Next.js editor route in
 * development (Turbopack compile). Errors are for the caller to ignore.
 */
export async function warmEditorRoute(
    href: string,
    options: { signal?: AbortSignal } = {},
): Promise<Response> {
    return fetch(href, {
        signal: options.signal,
        credentials: 'same-origin',
    });
}
