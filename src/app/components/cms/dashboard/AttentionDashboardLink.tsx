/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Anchor, Badge, Group, Text } from '@mantine/core';
import { useRouter } from 'next/navigation';
import { useAttentionOpenCount } from '../../../../hooks/useAttention';
import { useAuthUser } from '../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../types/auth/jwt-payload.types';

/** Dashboard stat: open Needs attention count, gated on scheduled job read. */
export function AttentionDashboardLink() {
  const router = useRouter();
  const { permissionChecker } = useAuthUser();
  const canRead = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_SCHEDULED_JOB_READ) ?? false;
  const { data: count, isLoading } = useAttentionOpenCount({ enabled: canRead });

  if (!canRead) {
    return null;
  }

  const openCount = count ?? 0;

  return (
    <Group gap="xs" data-testid="attention-dashboard-link">
      <Text size="sm" fw={600}>
        Needs attention:
      </Text>
      <Anchor
        component="button"
        type="button"
        onClick={() => router.push('/admin/attention')}
        aria-label={`Needs attention: ${openCount} open items`}
      >
        <Badge size="lg" variant={openCount > 0 ? 'filled' : 'light'} color={openCount > 0 ? 'violet' : 'gray'}>
          {isLoading ? '…' : openCount}
        </Badge>
      </Anchor>
    </Group>
  );
}