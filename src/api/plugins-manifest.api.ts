/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Plugin host manifest through the BFF (`GET /api/plugins/manifest`).
 *
 * Used by the plugin runtime provider and by admin hooks that read declared
 * JSON Logic operations. Kept as raw `fetch` so callers keep the same
 * credentials, headers and error handling they had before the layer move.
 *
 * @module api/plugins-manifest.api
 */

/**
 * GET `{baseUrl}/plugins/manifest` with session cookies.
 * Default `baseUrl` is `/api` (Next.js BFF).
 */
export async function fetchPluginsManifest(baseUrl = '/api'): Promise<Response> {
    return fetch(`${baseUrl}/plugins/manifest`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'include',
    });
}
