/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Suspense } from 'react';
import { LoadingScreen } from '../../components/shared/common/LoadingScreen';
import { AdminPageContainer } from '../../components/shared/common/AdminPageContainer';
import { TranslationsPage } from '../../components/cms/translations';
import { AdminShell } from '../../components/cms/admin-shell/AdminShell';
import { requireAdminPermission } from '../../_lib/admin-guard';
import { TRANSLATIONS_READ_PERMISSIONS } from '../../../config/admin-screens';

export const metadata = { title: 'Translations' };

export default async function AdminTranslationsPage() {
    await requireAdminPermission([...TRANSLATIONS_READ_PERMISSIONS]);
    return (
        <AdminShell>
            <Suspense fallback={<LoadingScreen />}>
                <AdminPageContainer>
                    <TranslationsPage />
                </AdminPageContainer>
            </Suspense>
        </AdminShell>
    );
}
