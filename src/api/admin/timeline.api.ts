/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type {
    ITestClockData,
    ITestClockRequest,
    ITestClockResponse,
    IUserTimelineData,
    IUserTimelineQuery,
    IUserTimelineResponse,
    TTimelineEventKind,
} from '../../shared';

/**
 * What narrows a timeline, as the server reads it (`IUserTimelineQuery`): `from` and `to` are a date
 * (`2026-11-01`, the whole day) or a UTC date and time, both ends included; `limit` is 1 to 200 (the server
 * default is 50); `action_id` keeps the job and trigger events of one action, and the cursor pages follow.
 */
export interface IUserTimelineParams extends Omit<IUserTimelineQuery, 'kinds' | 'cursor'> {
    kinds?: TTimelineEventKind[];
    /** The `next_cursor` of the previous page; send it with the same filters. */
    cursor?: string | null;
}

/** The participant timeline and the test clock (contracts C7 and C11). */
export const AdminTimelineApi = {
    async getTimeline(userId: number, params: IUserTimelineParams = {}): Promise<IUserTimelineData> {
        const query: Record<string, string> = {};
        if (params.from) query.from = params.from;
        if (params.to) query.to = params.to;
        if (params.kinds && params.kinds.length > 0) query.kinds = params.kinds.join(',');
        if (params.action_id !== undefined) query.action_id = String(params.action_id);
        if (params.cursor) query.cursor = params.cursor;
        if (params.limit) query.limit = String(params.limit);
        const response = await permissionAwareApiClient.get<IUserTimelineResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_USERS_TIMELINE,
            userId,
            { params: query },
        );
        return response.data.data;
    },

    /** Move the clock of a test participant forward (`1d`, `1w`, `<n>h`) or put it back to real time. */
    async moveTestClock(userId: number, body: ITestClockRequest): Promise<ITestClockData> {
        const response = await permissionAwareApiClient.post<ITestClockResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_USERS_TEST_CLOCK,
            body,
            userId,
        );
        return response.data.data;
    },
};
