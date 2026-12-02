/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Suspense } from 'react';
import { LoadingScreen } from '../../components/shared/common/LoadingScreen';
import { AdminPageContainer } from '../../components/shared/common/AdminPageContainer';
import { AttentionPage } from '../../components/cms/attention/AttentionPage';
import { AdminShell } from '../../components/cms/admin-shell/AdminShell';
import { requireAdminPermission } from '../../_lib/admin-guard';
import { PERMISSIONS } from '../../../types/auth/jwt-payload.types';

export const metadata = { title: 'Needs attention' };

export default async function AdminAttentionPage() {
  await requireAdminPermission(PERMISSIONS.ADMIN_SCHEDULED_JOB_READ);
  return (
    <AdminShell>
      <Suspense fallback={<LoadingScreen />}>
        <AdminPageContainer>
          <AttentionPage />
        </AdminPageContainer>
      </Suspense>
    </AdminShell>
  );
}