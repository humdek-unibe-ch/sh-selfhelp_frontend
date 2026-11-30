/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Suspense } from 'react';
import { LoadingScreen } from '../../../../components/shared/common/LoadingScreen';
import { AdminPageContainer } from '../../../../components/shared/common/AdminPageContainer';
import { AdminShell } from '../../../../components/cms/admin-shell/AdminShell';
import { requireAdminPermission } from '../../../../_lib/admin-guard';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import { UserTimelinePage } from '../../../../components/cms/users/user-timeline/UserTimelinePage';

export const metadata = { title: 'Participant timeline' };

export default async function AdminUserTimelineRoutePage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    await requireAdminPermission(PERMISSIONS.ADMIN_USER_READ);
    const { id } = await params;
    const userId = Number(id);

    return (
        <AdminShell>
            <Suspense fallback={<LoadingScreen />}>
                <AdminPageContainer>
                    <UserTimelinePage userId={userId} />
                </AdminPageContainer>
            </Suspense>
        </AdminShell>
    );
}