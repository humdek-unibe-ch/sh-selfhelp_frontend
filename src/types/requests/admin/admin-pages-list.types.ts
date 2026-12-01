/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { TDeletedFilter } from '../../common/deleted.types';

/** Query params for `GET /admin/pages` (contract C3: `deleted` needs `admin.page.delete`). */
export interface IAdminPagesListParams {
    deleted?: TDeletedFilter;
}