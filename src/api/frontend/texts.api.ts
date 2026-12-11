/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type { ISystemTextsApiResponse, ISystemTextsResponse } from '@selfhelp/shared';

/**
 * The system texts of the web audience in one language (`GET /texts/web`, public): the built-in
 * visitor labels with every override applied, plugin texts included.
 */
export async function getSystemTexts(audience: 'web', languageId: number): Promise<ISystemTextsResponse> {
    const response = await permissionAwareApiClient.get<ISystemTextsApiResponse>(
        API_CONFIG.ENDPOINTS.TEXTS_GET,
        audience,
        { params: { language_id: languageId } },
    );
    return response.data.data;
}
