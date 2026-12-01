/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IUserTimelineData } from '../../../shared';

/**
 * Contract guard for the participant timeline request (C7): the filters go to the server under the
 * names the route documents, `action_id` among them (F1-P6-A3), and only when they are set.
 */
const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('../../base.api', () => ({
    permissionAwareApiClient: { get: getMock, post: vi.fn() },
}));

import { AdminTimelineApi } from '../timeline.api';
import { API_CONFIG } from '../../../config/api.config';

const data: IUserTimelineData = {
    subject: { user_id: 42, label: 'Alex Example', is_test: false, test_clock_offset_seconds: 0 },
    events: [],
    next_cursor: null,
};

describe('AdminTimelineApi.getTimeline', () => {
    beforeEach(() => {
        getMock.mockReset();
        getMock.mockResolvedValue({ data: { data } });
    });

    it('sends nothing for a timeline without filters', async () => {
        await AdminTimelineApi.getTimeline(42);

        expect(getMock).toHaveBeenCalledWith(API_CONFIG.ENDPOINTS.ADMIN_USERS_TIMELINE, 42, { params: {} });
    });

    it('sends action_id together with the other filters and the cursor of the previous page', async () => {
        const result = await AdminTimelineApi.getTimeline(42, {
            from: '2026-11-01',
            to: '2026-11-30',
            kinds: ['job_planned', 'job_sent'],
            action_id: 5,
            cursor: 'cursor-5',
            limit: 20,
        });

        expect(getMock).toHaveBeenCalledWith(API_CONFIG.ENDPOINTS.ADMIN_USERS_TIMELINE, 42, {
            params: {
                from: '2026-11-01',
                to: '2026-11-30',
                kinds: 'job_planned,job_sent',
                action_id: '5',
                cursor: 'cursor-5',
                limit: '20',
            },
        });
        expect(result).toBe(data);
    });

    it('leaves action_id out when no action is chosen and sends it for an action with a small id', async () => {
        await AdminTimelineApi.getTimeline(42, { cursor: null, action_id: undefined });
        expect(getMock).toHaveBeenLastCalledWith(API_CONFIG.ENDPOINTS.ADMIN_USERS_TIMELINE, 42, { params: {} });

        await AdminTimelineApi.getTimeline(42, { action_id: 1 });
        expect(getMock).toHaveBeenLastCalledWith(API_CONFIG.ENDPOINTS.ADMIN_USERS_TIMELINE, 42, {
            params: { action_id: '1' },
        });
    });
});
