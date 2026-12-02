/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type {
    IAttentionItem,
    IAttentionItemResponse,
    IAttentionListData,
    IAttentionListResponse,
    IResolveAttentionRequest,
    TAttentionKind,
} from '../../shared';

export interface IAttentionListParams {
    /** `open` (default on the server) or `resolved`. */
    status?: 'open' | 'resolved';
    kind?: TAttentionKind;
    /** Items of test participants are left out unless asked for (C11). */
    include_test?: boolean;
    page?: number;
    page_size?: number;
}

/** The Needs attention list (contract C13): what a person must look at about planning and sending. */
export const AdminAttentionApi = {
    async list(params: IAttentionListParams = {}): Promise<IAttentionListData> {
        const query: Record<string, string> = {};
        if (params.status) query.status = params.status;
        if (params.kind) query.kind = params.kind;
        if (params.include_test) query.include_test = 'true';
        if (params.page) query.page = String(params.page);
        if (params.page_size) query.page_size = String(params.page_size);
        const response = await permissionAwareApiClient.get<IAttentionListResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_ATTENTION_LIST,
            { params: query },
        );
        return response.data.data;
    },

    /** Close an item by hand with a note (`resolution: "handled"`). */
    async resolve(itemId: number, note: string): Promise<IAttentionItem> {
        const body: IResolveAttentionRequest = { note };
        const response = await permissionAwareApiClient.post<IAttentionItemResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_ATTENTION_RESOLVE,
            body,
            itemId,
        );
        return response.data.data;
    },
};
