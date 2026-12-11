/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Suspense } from 'react';
import { LoadingScreen } from '../../components/shared/common/LoadingScreen';
import { AdminPageContainer } from '../../components/shared/common/AdminPageContainer';
import { ConfigGlobalValuesPanel } from '../../components/cms/pages/configuration-page-editor/ConfigGlobalValuesPanel';
import { AdminShell } from '../../components/cms/admin-shell/AdminShell';
import { requireAdminPermission } from '../../_lib/admin-guard';
import { PERMISSIONS } from '../../../types/auth/jwt-payload.types';

export const metadata = { title: 'Global values' };

/**
 * The global values on their own screen, for everyone with `admin.text.read` (B23): the same panel the configuration
 * page `sh-global-values` shows, which a text reader without a page right cannot open. Read only without
 * `admin.text.update`.
 */
export default async function AdminGlobalValuesPage() {
    await requireAdminPermission(PERMISSIONS.ADMIN_TEXT_READ);
    return (
        <AdminShell>
            <Suspense fallback={<LoadingScreen />}>
                <AdminPageContainer>
                    <ConfigGlobalValuesPanel />
                </AdminPageContainer>
            </Suspense>
        </AdminShell>
    );
}
