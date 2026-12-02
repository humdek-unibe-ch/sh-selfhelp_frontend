/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Anchor, Badge } from '@mantine/core';
import { RevisionHistoryModal } from '../../../shared/history';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import { parseRevisionRef } from '../../../../../utils/revision-refs';
import type { IRevisionHistoryItem } from '../../../../../shared';

interface IActionRefHistoryLinkProps {
  actionName: string | null | undefined;
  actionRef: string | null | undefined;
}

/**
 * Opens the shared action history for the id in `action_ref` and marks the planning version.
 * Without `admin.action.read` the history cannot be opened (the route is refused), so the label
 * stays plain text, as on the user timeline.
 */
export function ActionRefHistoryLink({ actionName, actionRef }: IActionRefHistoryLinkProps) {
  const { permissionChecker } = useAuthUser();
  const canOpenHistory = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_ACTION_READ) ?? false;
  const [opened, setOpened] = useState(false);
  const parsed = parseRevisionRef(actionRef);
  const label = actionName
    ? `${actionName}${parsed ? ` (v${parsed.version})` : ''}`
    : actionRef ?? '—';

  if (!parsed || !canOpenHistory) {
    return <span>{label}</span>;
  }

  return (
    <>
      <Anchor
        component="button"
        type="button"
        size="sm"
        onClick={() => setOpened(true)}
        aria-label={`Open history for action ${parsed.id}, version ${parsed.version}`}
      >
        {label}
      </Anchor>
      <RevisionHistoryModal
        opened={opened}
        onClose={() => setOpened(false)}
        kind="action"
        itemId={parsed.id}
        title={`History · action ${actionName ?? parsed.id}`}
        renderActions={(item: IRevisionHistoryItem) =>
          item.version === parsed.version ? (
            <Badge size="xs" variant="light" color="blue">
              Planned this job
            </Badge>
          ) : null
        }
      />
    </>
  );
}