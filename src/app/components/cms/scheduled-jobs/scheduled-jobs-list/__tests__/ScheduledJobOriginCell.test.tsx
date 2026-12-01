/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ScheduledJobOriginCell } from '../ScheduledJobOriginCell';
import type { IScheduledJob } from '../../../../../../types/responses/admin/scheduled-jobs.types';

const rights = vi.hoisted(() => ({ readActions: true }));
vi.mock('../../../../../../hooks/useUserData', () => ({
  useAuthUser: () => ({
    permissionChecker: {
      hasPermission: (p: string) => (p === 'admin.action.read' ? rights.readActions : true),
    },
  }),
}));

vi.mock('../../../../../../hooks/useRevisionHistory', () => ({
  useRevisionHistory: () => ({
    data: {
      items: [
        {
          version: 2,
          created_at: '2026-01-01',
          operation: 'update',
          source: 'admin',
          actor_kind: 'user',
          actor: { id: 1, name: 'Ada' },
          changed_fields: 1,
          is_checkpoint: false,
        },
      ],
      total: 1,
      page: 1,
      page_size: 20,
      current_version: 2,
    },
    isLoading: false,
    error: null,
  }),
}));

function job(partial: Partial<IScheduledJob>): IScheduledJob {
  return {
    id: 1,
    id_users: 1,
    user_email: 'u@example.com',
    action_name: 'Reminder',
    action_ref: 'action:4@v2',
    data_table_name: null,
    data_row: null,
    job_types: 'email',
    status: 'Done',
    status_code: 'done',
    description: 'x',
    date_scheduled: '2026-01-01',
    date_created: '2026-01-01',
    date_to_be_executed: '2026-01-02',
    date_executed: null,
    user_timezone: 'UTC',
    recipient_email: null,
    recipient_user_id: null,
    recipient_is_external: false,
    delivery_policy: null,
    config: {},
    ...partial,
  };
}

describe('ScheduledJobOriginCell', () => {
  beforeEach(() => {
    rights.readActions = true;
  });

  it('shows action link, record ref, position and arm', () => {
    renderWithProviders(
      <ScheduledJobOriginCell
        job={job({
          record_ref: 'record:812@v2',
          position: { block: 1, job: 2, reminder: 1, iteration: 3, block_key: 'b', job_key: 'j', reminder_key: 'r' },
          arm: ['arm_a'],
        })}
      />,
    );
    expect(screen.getByText(/Record 812, version 2/)).toBeInTheDocument();
    expect(screen.getByText(/Block 1 · Job 2 · Reminder 1 · repeat 3/)).toBeInTheDocument();
    expect(screen.getByText('arm_a')).toBeInTheDocument();
  });

  it('shows hidden randomized and content removed', () => {
    renderWithProviders(
      <ScheduledJobOriginCell
        job={job({ arm_hidden: true, arm: null, redacted_at: '2026-06-01T12:00:00Z', status: 'Skipped', status_code: 'skipped', reason: 'condition_false' })}
      />,
    );
    expect(screen.getAllByText(/Hidden \(randomized\)/).length).toBeGreaterThan(0);
    expect(screen.getByText('Content removed')).toBeInTheDocument();
  });

  it('opens action history with planning version badge', async () => {
    renderWithProviders(<ScheduledJobOriginCell job={job({})} />);
    await userEvent.click(screen.getByRole('button', { name: /Open history for action 4/i }));
    expect(await screen.findByText('Planned this job')).toBeInTheDocument();
  });

  it('keeps the action label plain text without admin.action.read (the history route is refused)', () => {
    rights.readActions = false;
    renderWithProviders(<ScheduledJobOriginCell job={job({})} />);
    expect(screen.getByText('Reminder (v2)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Open history for action/i })).not.toBeInTheDocument();
  });
});