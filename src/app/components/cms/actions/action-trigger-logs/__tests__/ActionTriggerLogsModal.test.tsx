/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ActionTriggerLogsModal } from '../ActionTriggerLogsModal';
import type { IActionTriggerLogItem } from '../../../../../../types/responses/admin/actions.types';

const logs = vi.hoisted(() => ({
  data: undefined as { items: IActionTriggerLogItem[]; total: number } | undefined,
  error: null as unknown,
  isLoading: false,
  isError: false,
  /** What `useActionArmsBlinded` answers: the detail of the action said `403 arms_hidden`. */
  blinded: false,
  blindedAsked: [] as Array<{ actionId: number; enabled: boolean | undefined }>,
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
  useAuthUser: () => ({ permissionChecker: { hasPermission: () => true } }),
}));

vi.mock('../../../../../../hooks/useActions', () => ({
  useActionTriggerLogs: () => ({
    data: logs.data,
    error: logs.error,
    isLoading: logs.isLoading,
    isError: logs.isError,
  }),
  useActionArmsBlinded: (actionId: number, options?: { enabled?: boolean }) => {
    logs.blindedAsked.push({ actionId, enabled: options?.enabled });
    return logs.blinded;
  },
}));

const sampleItem: IActionTriggerLogItem = {
  id: 1,
  action_ref: 'action:2@v1',
  record_ref: 'record:5@v1',
  id_users: 9,
  trigger: 'updated',
  occurred_at: '2026-01-01T10:00:00Z',
  plan_job_id: 44,
  outcome: { planned: true, blocks: [] },
};

describe('ActionTriggerLogsModal', () => {
  beforeEach(() => {
    logs.blinded = false;
    logs.blindedAsked = [];
    logs.error = null;
    logs.isError = false;
    logs.isLoading = false;
    logs.data = { items: [sampleItem], total: 1 };
  });

  it('lists rows with trigger words and expandable outcome tree', async () => {
    renderWithProviders(<ActionTriggerLogsModal opened onClose={vi.fn()} actionId={2} actionName="Demo" />);
    expect(screen.getByText('Record updated')).toBeInTheDocument();
    expect(screen.getByText(/Record 5, version 1/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Expand outcome/i }));
    expect(screen.getAllByText('Planned').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Hidden \(randomized\)/)).not.toBeInTheDocument();
  });

  it('shows the neutral text in place of the blocks when the caller is blinded for the action', async () => {
    logs.blinded = true;
    logs.data = {
      items: [{ ...sampleItem, outcome: { planned: true, blocks: [] } }],
      total: 1,
    };
    renderWithProviders(<ActionTriggerLogsModal opened onClose={vi.fn()} actionId={2} actionName="Demo" />);
    await userEvent.click(screen.getByRole('button', { name: /Expand outcome/i }));
    expect(screen.getAllByText(/Hidden \(randomized\)/).length).toBeGreaterThan(0);
    expect(screen.getByTestId('outcome-hidden-note')).toBeInTheDocument();
  });

  it('asks the blinding question for this action only while the dialog is open', () => {
    renderWithProviders(<ActionTriggerLogsModal opened={false} onClose={vi.fn()} actionId={2} actionName="Demo" />);
    expect(logs.blindedAsked.at(-1)).toEqual({ actionId: 2, enabled: false });
    renderWithProviders(<ActionTriggerLogsModal opened onClose={vi.fn()} actionId={2} actionName="Demo" />);
    expect(logs.blindedAsked.at(-1)).toEqual({ actionId: 2, enabled: true });
  });

  it('shows arms_hidden explanation', () => {
    logs.data = undefined;
    logs.isError = true;
    logs.error = { response: { status: 403, data: { error: 'arms_hidden', data: { code: 'arms_hidden' } } } };
    renderWithProviders(<ActionTriggerLogsModal opened onClose={vi.fn()} actionId={2} actionName="Demo" />);
    expect(screen.getByText(/Its arms, texts and versions are hidden/i)).toBeInTheDocument();
  });

  it('shows empty state', () => {
    logs.data = { items: [], total: 0 };
    renderWithProviders(<ActionTriggerLogsModal opened onClose={vi.fn()} actionId={2} actionName="Demo" />);
    expect(screen.getByText(/Nothing triggered this action yet/i)).toBeInTheDocument();
  });
});
