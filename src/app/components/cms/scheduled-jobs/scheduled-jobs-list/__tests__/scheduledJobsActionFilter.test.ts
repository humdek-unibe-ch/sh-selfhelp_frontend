/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { permissionAwareApiClient } from '../../../../../../api/base.api';
import { AdminScheduledJobsApi } from '../../../../../../api/admin/scheduled-jobs.api';

describe('Scheduled jobs action filter (actionId param)', () => {
  beforeEach(() => {
    vi.spyOn(permissionAwareApiClient, 'get').mockResolvedValue({
      data: {
        status: 200,
        data: { scheduledJobs: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 0 },
      },
    } as never);
  });

  it('sends actionId to the list endpoint', async () => {
    await AdminScheduledJobsApi.getScheduledJobs({ actionId: 4, page: 1, pageSize: 20 });
    const get = vi.mocked(permissionAwareApiClient.get);
    expect(get).toHaveBeenCalled();
    const config = get.mock.calls[0][1] as { params?: Record<string, string> } | undefined;
    expect(config?.params?.actionId).toBe('4');
  });
});