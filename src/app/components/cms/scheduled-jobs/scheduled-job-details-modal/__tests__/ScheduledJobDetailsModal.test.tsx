/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ScheduledJobDetailsModal } from '../ScheduledJobDetailsModal';
import type { IScheduledJobDetailData } from '../../../../../../types/responses/admin/scheduled-jobs.types';

const job: IScheduledJobDetailData = {
  id: 7,
  status: { id: 2, value: 'Done', code: 'done' },
  job_type: { id: 1, value: 'email', code: 'email' },
  description: 'Willkommen',
  date_create: '2026-12-11T12:46:19',
  date_to_be_executed: '2026-12-11T12:46:19',
  date_executed: '2026-12-11T12:46:53',
  config: JSON.stringify({
    email: {
      from_name: 'SelfHelp Platform',
      from_email: 'selfhelp@example.test',
      subject: 'Willkommen bei der QA-Studie',
      is_html: true,
      recipient_emails: 'qa@example.test',
      body: '<p>Willkommen bei der SelfHelp-Plattform!</p>',
    },
  }),
  recipients: [],
  users: [],
  tasks: [],
  transactions: [],
};

vi.mock('../../../../../../hooks/useScheduledJobs', () => ({
  useScheduledJob: (id: number) => ({ data: id === 7 ? { data: job } : undefined, isLoading: id === 8 }),
  useScheduledJobTransactions: () => ({ data: { data: [] }, isLoading: false }),
}));

vi.mock('../../utils/useScheduledJobRights', () => ({
  useScheduledJobRights: () => ({ canExecute: false, canDelete: false, canManage: false }),
}));

vi.mock('../ScheduledJobOriginPanel', () => ({ ScheduledJobOriginPanel: () => null }));
vi.mock('../ScheduledJobDeliveryPanel', () => ({ ScheduledJobDeliveryPanel: () => null }));

describe('ScheduledJobDetailsModal', () => {
  it('draws the HTML email body on the theme surface', () => {
    renderWithProviders(<ScheduledJobDetailsModal opened onClose={() => {}} jobId={7} />);

    const body = screen.getByText('Willkommen bei der SelfHelp-Plattform!');
    const surface = body.closest('.mantine-Paper-root') as HTMLElement | null;

    expect(surface).not.toBeNull();
    expect(surface?.style.backgroundColor).toBe('');
  });

  it('keeps the last job while it closes', () => {
    const { rerender } = renderWithProviders(<ScheduledJobDetailsModal opened onClose={() => {}} jobId={7} />);

    rerender(<ScheduledJobDetailsModal opened={false} onClose={() => {}} jobId={undefined} />);

    expect(screen.queryByText('Scheduled Job ID: undefined')).toBeNull();
    expect(screen.queryByText('Failed to load job details')).toBeNull();
  });

  it('does not report a failure while the job is still loading', () => {
    renderWithProviders(<ScheduledJobDetailsModal opened onClose={() => {}} jobId={8} />);

    expect(screen.getByText('Scheduled Job ID: 8')).toBeInTheDocument();
    expect(screen.queryByText('Failed to load job details')).toBeNull();
  });

  it('reports a job that could not be loaded', () => {
    renderWithProviders(<ScheduledJobDetailsModal opened onClose={() => {}} jobId={9} />);

    expect(screen.getByText('Failed to load job details')).toBeInTheDocument();
  });
});
