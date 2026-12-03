/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * F472: CACHE_TIERS.REAL_TIME says queries must always re-fetch on mount, but the
 * app default is `refetchOnMount: false`. A hook that only copies `staleTime: 0`
 * (or pairs REAL_TIME with `refetchOnMountWhenInvalidated`) keeps its cached
 * copy when its screen opens again with no invalidation. The tier itself must
 * carry `refetchOnMount: true`, and every REAL_TIME reader must spread it.
 */

const {
    getActionTriggerLogs,
    listAttention,
    getDataRows,
    getTableColumns,
    getVariables,
    previewQuery,
    listRevisionHistory,
    getTimeline,
} = vi.hoisted(() => ({
    getActionTriggerLogs: vi.fn(),
    listAttention: vi.fn(),
    getDataRows: vi.fn(),
    getTableColumns: vi.fn(),
    getVariables: vi.fn(),
    previewQuery: vi.fn(),
    listRevisionHistory: vi.fn(),
    getTimeline: vi.fn(),
}));

vi.mock('../../api/admin/action.api', () => ({
    AdminActionApi: { getActionTriggerLogs },
}));
vi.mock('../../api/admin/attention.api', () => ({
    AdminAttentionApi: { list: listAttention },
}));
vi.mock('../../api/admin/data.api', () => ({
    AdminDataApi: { getDataRows, getTableColumns, previewQuery },
}));
vi.mock('../../api/admin/interpolation.api', () => ({
    AdminInterpolationApi: { getVariables },
}));
vi.mock('../../api/admin/revision-history.api', () => ({
    AdminRevisionHistoryApi: { list: listRevisionHistory },
}));
vi.mock('../../api/admin/timeline.api', () => ({
    AdminTimelineApi: { getTimeline },
}));

import { useActionTriggerLogs } from '../useActions';
import { useAttentionList } from '../useAttention';
import { useDataRows, useTableColumns } from '../useData';
import { useInterpolationVariables } from '../useInterpolationVariables';
import { useQueryPreview } from '../useQueryPreview';
import { useRevisionHistory } from '../useRevisionHistory';
import { useUserTimeline } from '../useUserTimeline';
import { REACT_QUERY_CONFIG } from '../../config/react-query.config';

interface IReader {
    name: string;
    api: Mock;
    value: unknown;
    useReader: () => { isSuccess: boolean; fetchStatus: 'fetching' | 'paused' | 'idle' };
}

const READERS: IReader[] = [
    {
        name: 'useActionTriggerLogs',
        api: getActionTriggerLogs,
        value: { logs: [], pagination: { page: 1, page_size: 20, total: 0 } },
        useReader: () => useActionTriggerLogs(7),
    },
    {
        name: 'useAttentionList',
        api: listAttention,
        value: { items: [], open_count: 0, pagination: { page: 1, page_size: 20, total: 0 } },
        useReader: () => useAttentionList({ status: 'open' }),
    },
    {
        name: 'useDataRows',
        api: getDataRows,
        value: { rows: [] },
        useReader: () => useDataRows({ table_name: '218' }),
    },
    {
        name: 'useTableColumns',
        api: getTableColumns,
        value: { columns: [] },
        useReader: () => useTableColumns('218'),
    },
    {
        name: 'useInterpolationVariables',
        api: getVariables,
        value: { 'record.section_1': 'Field' },
        useReader: () => useInterpolationVariables('section', 240),
    },
    {
        name: 'useQueryPreview',
        api: previewQuery,
        value: {
            data_table: null,
            columns: [],
            route_params: {},
            route_requirements: {},
            raw_filter: '',
            prepared_filter: '',
            selected_columns: '',
            own_entries_only: false,
            language_id: 2,
            timezone_code: 'UTC',
            errors: [],
            warnings: [],
            stored_procedure: { name: '', call: '', parameters: {} },
            sql_shape: '',
        },
        useReader: () => useQueryPreview({ section_id: 1 }, true),
    },
    {
        name: 'useRevisionHistory',
        api: listRevisionHistory,
        value: { revisions: [], pagination: { page: 1, page_size: 20, total: 0 } },
        useReader: () => useRevisionHistory('group', 3),
    },
    {
        name: 'useUserTimeline',
        api: getTimeline,
        value: { events: [], next_cursor: null },
        useReader: () => {
            const result = useUserTimeline(42, {});
            return {
                isSuccess: result.isSuccess,
                fetchStatus: result.fetchStatus,
            };
        },
    },
];

function appQueryClient(): QueryClient {
    return new QueryClient({ defaultOptions: REACT_QUERY_CONFIG.DEFAULT_OPTIONS });
}

function wrapper(queryClient: QueryClient) {
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    };
}

afterEach(() => {
    for (const reader of READERS) {
        reader.api.mockReset();
    }
});

describe('CACHE_TIERS.REAL_TIME', () => {
    it('carries refetchOnMount so the app default cannot silence it', () => {
        expect(REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME.refetchOnMount).toBe(true);
        expect(REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME.staleTime).toBe(0);
    });
});

describe.each(READERS)('$name', (reader) => {
    it('refetches when its screen opens again, without any invalidation', async () => {
        reader.api.mockResolvedValue(reader.value);
        const queryClient = appQueryClient();

        const first = renderHook(() => reader.useReader(), { wrapper: wrapper(queryClient) });
        await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
        expect(reader.api).toHaveBeenCalledTimes(1);
        first.unmount();

        // No invalidateQueries: the REAL_TIME tier alone must force the second fetch.
        const second = renderHook(() => reader.useReader(), { wrapper: wrapper(queryClient) });

        expect(second.result.current.fetchStatus).toBe('fetching');
        await waitFor(() => expect(reader.api).toHaveBeenCalledTimes(2));
        queryClient.clear();
    });
});
