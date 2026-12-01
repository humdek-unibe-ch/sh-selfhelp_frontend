/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../../../../../api/base.api';
import { API_CONFIG } from '../../../../../config/api.config';
import type { IBaseApiResponse } from '../../../../../types/responses/common/response-envelope.types';
import type { IDataTableColumnsResponse } from '../../../../../types/responses/admin/data.types';

/** Read-only columns fetch for the action schedule editor. */
export async function fetchActionTableColumns(tableName: string): Promise<IDataTableColumnsResponse> {
    const response = await permissionAwareApiClient.get<IBaseApiResponse<IDataTableColumnsResponse>>(
        API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_COLUMNS_GET,
        tableName,
    );
    return response.data.data;
}