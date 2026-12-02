/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ScheduledJobDeliveryPanel } from '../ScheduledJobDeliveryPanel';
import type { IScheduledJobDetailData } from '../../../../../../types/responses/admin/scheduled-jobs.types';

const resolveDelivery = vi.fn();

vi.mock('../../../../../../hooks/useScheduledJobs', () => ({
  useResolveDeliveryMutation: () => ({
    mutateAsync: resolveDelivery,
    isPending: false,
  }),
}));

const rights = vi.hoisted(() => ({ canManage: true }));
vi.mock('../../utils/useScheduledJobRights', () => ({
  useScheduledJobRights: () => ({ canExecute: false, canDelete: false, canManage: rights.canManage }),
}));

function job(partial: Partial<IScheduledJobDetailData>): IScheduledJobDetailData {
  return {
    id: 10,
    status: { id: 1, value: 'Delivery unknown', code: 'delivery_unknown' },
    job_type: { id: 1, value: 'email', code: 'email' },
    description: 'Mail',
    date_create: '2026-01-01',
    date_to_be_executed: '2026-01-02',
    date_executed: null,
    config: null,
    recipients: [],
    users: [],
    tasks: [],
    transactions: [],
    ...partial,
  };
}

describe('ScheduledJobDeliveryPanel', () => {
  beforeEach(() => {
    rights.canManage = true;
    resolveDelivery.mockReset();
    resolveDelivery.mockResolvedValue({});
  });

  it('shows both buttons for delivery_unknown with manage right', () => {
    renderWithProviders(<ScheduledJobDeliveryPanel job={job({})} />);
    expect(screen.getByRole('button', { name: 'Mark as sent' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send again' })).toBeInTheDocument();
  });

  it('calls resolveDelivery with sent after note', async () => {
    renderWithProviders(<ScheduledJobDeliveryPanel job={job({})} />);
    await userEvent.click(screen.getByRole('button', { name: 'Mark as sent' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByTestId('resolve-delivery-note'), 'Checked logs');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark as sent' }));
    expect(resolveDelivery).toHaveBeenCalledWith({ jobId: 10, outcome: 'sent', note: 'Checked logs' });
  });

  it('calls resolveDelivery with resend', async () => {
    renderWithProviders(<ScheduledJobDeliveryPanel job={job({})} />);
    await userEvent.click(screen.getByRole('button', { name: 'Send again' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByTestId('resolve-delivery-note'), 'Try again');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send again' }));
    expect(resolveDelivery).toHaveBeenCalledWith({ jobId: 10, outcome: 'resend', note: 'Try again' });
  });

  it('hides Send again for redacted jobs', () => {
    renderWithProviders(<ScheduledJobDeliveryPanel job={job({ redacted_at: '2026-06-01T00:00:00Z' })} />);
    expect(screen.queryByRole('button', { name: 'Send again' })).not.toBeInTheDocument();
    expect(screen.getByText(/content of this job was removed/i)).toBeInTheDocument();
  });

  it('renders nothing without manage right', () => {
    rights.canManage = false;
    renderWithProviders(<ScheduledJobDeliveryPanel job={job({})} />);
    expect(screen.queryByTestId('delivery-unknown-panel')).not.toBeInTheDocument();
  });
});