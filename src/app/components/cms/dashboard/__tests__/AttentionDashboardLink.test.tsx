/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { AttentionDashboardLink } from '../AttentionDashboardLink';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { ATTENTION_QUERY_KEYS } from '../../../../../hooks/useAttention';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

const auth = vi.hoisted(() => ({ read: true, count: 3 }));
vi.mock('../../../../../hooks/useUserData', () => ({
  useAuthUser: () => ({
    permissionChecker: {
      hasPermission: (p: string) => (p === 'admin.scheduled_job.read' ? auth.read : false),
    },
  }),
}));

vi.mock('../../../../../hooks/useAttention', async (importOriginal) => {
  const orig = await importOriginal<Record<string, unknown>>();
  return {
    ...orig,
    useAttentionOpenCount: () => ({ data: auth.count, isLoading: false }),
  };
});

describe('AttentionDashboardLink', () => {
  beforeEach(() => {
    auth.read = true;
    auth.count = 3;
    push.mockReset();
  });

  it('renders count and links to attention', async () => {
    renderWithProviders(<AttentionDashboardLink />);
    expect(screen.getByText('3')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Needs attention: 3/i }));
    expect(push).toHaveBeenCalledWith('/admin/attention');
  });

  it('hides without read permission', () => {
    auth.read = false;
    renderWithProviders(<AttentionDashboardLink />);
    expect(screen.queryByTestId('attention-dashboard-link')).not.toBeInTheDocument();
  });

  it('uses the shared ATTENTION_ALL root (invalidation target)', () => {
    expect(REACT_QUERY_CONFIG.QUERY_KEYS.ATTENTION_ALL).toEqual(
      expect.arrayContaining(['attention']),
    );
    expect(ATTENTION_QUERY_KEYS.openCount()[0]).toBe('attention');
  });
});