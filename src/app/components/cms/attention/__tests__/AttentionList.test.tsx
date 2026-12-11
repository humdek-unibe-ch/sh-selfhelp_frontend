/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { openFilterCards } from '../../../../../test-utils/openFilterCards';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { AttentionList } from '../AttentionList';
import type { IAttentionItem } from '../../../../../shared';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();

vi.mock('../../scheduled-jobs/scheduled-job-details-modal/ScheduledJobDetailsModal', () => ({
  ScheduledJobDetailsModal: () => null,
}));

const params = vi.hoisted(() => ({ last: null as Record<string, unknown> | null }));
const resolveMock = vi.fn();

vi.mock('../../../../../hooks/useAttention', () => ({
  useAttentionList: (p: Record<string, unknown>) => {
    params.last = p;
    return {
      data: {
        items: p.status === 'resolved'
          ? [
              {
                id: 2,
                kind: 'delivery_failed',
                action_id: 1,
                action_name: 'A',
                action_ref: null,
                record_ref: null,
                user_id: null,
                job_id: null,
                detail: {},
                detail_hidden: false,
                created_at: '2026-01-01',
                resolved_at: '2026-01-02',
                resolved_by_user_id: 3,
                resolution: 'handled',
                note: 'Fixed',
              } satisfies IAttentionItem,
            ]
          : [
              {
                id: 1,
                kind: 'delivery_unknown',
                action_id: 1,
                action_name: 'A',
                action_ref: 'action:1@v1',
                record_ref: 'record:2@v1',
                user_id: 5,
                job_id: 9,
                detail: { error: 'timeout' },
                detail_hidden: true,
                created_at: '2026-01-01',
                resolved_at: null,
                resolved_by_user_id: null,
                resolution: null,
                note: null,
              } satisfies IAttentionItem,
            ],
        total: 1,
        page: 1,
        page_size: 20,
        open_count: 1,
      },
      isFetching: false,
      refetch: vi.fn(),
    };
  },
  useAttentionOpenCount: () => ({ data: 1 }),
  useResolveAttention: () => ({ mutateAsync: resolveMock, isPending: false }),
}));

const rights = vi.hoisted(() => ({ manage: true }));
vi.mock('../../../../../hooks/useUserData', () => ({
  useAuthUser: () => ({
    permissionChecker: {
      hasPermission: (p: string) => (p === 'admin.scheduled_job.manage' ? rights.manage : true),
    },
  }),
}));

describe('AttentionList', () => {
    beforeEach(() => openFilterCards('attention'));

  beforeEach(() => {
    params.last = null;
    rights.manage = true;
    resolveMock.mockReset();
    resolveMock.mockResolvedValue({});
  });

  it('requests open status by default and resolved when tab changes', async () => {
    renderWithProviders(<AttentionList />);
    expect(params.last?.status).toBe('open');
    await userEvent.click(screen.getByRole('tab', { name: 'Resolved' }));
    expect(params.last?.status).toBe('resolved');
    expect(screen.getByText(/Handled by user 3/)).toBeInTheDocument();
  });

  it('sends kind and include_test filters', async () => {
    renderWithProviders(<AttentionList />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Test participants' }));
    await userEvent.click(await screen.findByText('Include test participants'));
    await userEvent.click(screen.getByRole('button', { name: /apply/i }));
    expect(params.last?.include_test).toBe(true);
  });

  it('lets the person include test participants without a crash, and waits for Apply', async () => {
    renderWithProviders(<AttentionList />);
    const choice = screen.getByRole('combobox', { name: 'Test participants' });
    expect(choice).toHaveValue('Hide test participants');
    await userEvent.click(choice);
    await userEvent.click(await screen.findByText('Include test participants'));
    expect(choice).toHaveValue('Include test participants');
    expect(params.last?.include_test).toBeUndefined();
    expect(screen.getByRole('button', { name: /apply/i })).toBeEnabled();
  });

  it('shows hidden detail text', () => {
    renderWithProviders(<AttentionList />);
    expect(screen.getByText(/Hidden \(randomized\)/)).toBeInTheDocument();
  });

  it('marks as handled with required note', async () => {
    renderWithProviders(<AttentionList />);
    await userEvent.click(screen.getByLabelText('Mark as handled'));
    await waitFor(() => expect(screen.getByTestId('resolve-attention-note')).toBeInTheDocument());
    await userEvent.type(screen.getByTestId('resolve-attention-note'), 'Looked at logs');
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark as handled' }));
    expect(resolveMock).toHaveBeenCalledWith({ itemId: 1, note: 'Looked at logs' });
  });

  it('hides resolve action without manage right', () => {
    rights.manage = false;
    renderWithProviders(<AttentionList />);
    expect(screen.queryByRole('button', { name: 'Mark as handled' })).not.toBeInTheDocument();
  });

  it('changes rows per page only when Apply is pressed', async () => {
    renderWithProviders(<AttentionList />);
    expect(params.last?.page_size).toBe(20);
    await userEvent.click(screen.getByRole('combobox', { name: 'Rows per page' }));
    await userEvent.click(await screen.findByRole('option', { name: '50', hidden: true }));
    expect(params.last?.page_size).toBe(20);
    await userEvent.click(screen.getByRole('button', { name: /apply/i }));
    expect(params.last?.page_size).toBe(50);
  });

  it('shows the Actions column on open items and the Resolution column on resolved ones', async () => {
    renderWithProviders(<AttentionList />);
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Resolution' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Resolved' }));
    expect(screen.getByRole('columnheader', { name: 'Resolution' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
  });
});
