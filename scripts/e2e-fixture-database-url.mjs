/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Map a suite DATABASE_URL (APP_ENV=test, doctrine dbname_suffix) to the final
 * schema name used by fixture-plugin install (APP_ENV=dev, no suffix).
 */

/**
 * @param {string} databaseUrl
 * @param {string} [testToken]
 * @returns {string}
 */
export function fixtureInstallDatabaseUrl(databaseUrl, testToken = process.env.TEST_TOKEN ?? '') {
    const suffix = `_test${testToken}`;
    let parsed;
    try {
        parsed = new URL(databaseUrl);
    } catch {
        return databaseUrl;
    }
    const dbName = decodeURIComponent((parsed.pathname || '').replace(/^\//, ''));
    if (!dbName) {
        return databaseUrl;
    }
    // Always append: a base that already ends in `_test` (CI `selfhelp_test`)
    // still gets another `_test` under APP_ENV=test (`selfhelp_test_test`).
    parsed.pathname = `/${dbName}${suffix}`;
    return parsed.href;
}
