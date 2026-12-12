/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { fixtureInstallDatabaseUrl } from '../../../scripts/e2e-fixture-database-url.mjs';

describe('fixtureInstallDatabaseUrl', () => {
    it('appends the doctrine test suffix to the suite DATABASE_URL database name', () => {
        expect(
            fixtureInstallDatabaseUrl(
                'mysql://root:root@127.0.0.1:3320/selfhelp_e2e?serverVersion=8.0&charset=utf8mb4',
                '',
            ),
        ).toBe('mysql://root:root@127.0.0.1:3320/selfhelp_e2e_test?serverVersion=8.0&charset=utf8mb4');
    });

    it('still appends when the base name already ends with _test (CI selfhelp_test)', () => {
        expect(
            fixtureInstallDatabaseUrl('mysql://root:root@127.0.0.1:3306/selfhelp_test?serverVersion=8.0', ''),
        ).toBe('mysql://root:root@127.0.0.1:3306/selfhelp_test_test?serverVersion=8.0');
    });

    it('appends TEST_TOKEN after _test', () => {
        expect(
            fixtureInstallDatabaseUrl('mysql://root:root@127.0.0.1:3306/selfhelp_test?serverVersion=8.0', 'ci'),
        ).toBe('mysql://root:root@127.0.0.1:3306/selfhelp_test_testci?serverVersion=8.0');
    });
});
